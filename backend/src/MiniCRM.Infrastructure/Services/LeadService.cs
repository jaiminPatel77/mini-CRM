using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Exceptions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class LeadService : ILeadService
{
    private readonly MiniCrmDbContext _db;
    private readonly ITenantContext _tenantContext;
    private readonly ILeadActivityService _activityService;
    private readonly ICrmNotificationService _notificationService;

    public LeadService(
        MiniCrmDbContext db,
        ITenantContext tenantContext,
        ILeadActivityService activityService,
        ICrmNotificationService notificationService)
    {
        _db = db;
        _tenantContext = tenantContext;
        _activityService = activityService;
        _notificationService = notificationService;
    }

    public async Task<PaginatedResult<LeadDto>> GetLeadsAsync(
        LeadFilterParams filterParams,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        var query = _db.Leads
            .AsNoTracking()
            .Include(l => l.AssignedToUser)
            .AsQueryable();

        // Search by customer name or phone number
        if (!string.IsNullOrWhiteSpace(filterParams.Search))
        {
            var search = filterParams.Search.Trim().ToLower();
            query = query.Where(l =>
                l.CustomerName.ToLower().Contains(search) ||
                (l.PhoneNumber != null && l.PhoneNumber.Contains(search)));
        }

        // Status filter
        if (filterParams.Status.HasValue)
        {
            query = query.Where(l => l.Status == filterParams.Status.Value);
        }

        // Assigned user filter
        if (filterParams.AssignedToUserId.HasValue)
        {
            query = query.Where(l => l.AssignedToUserId == filterParams.AssignedToUserId.Value);
        }

        // Date range filters
        if (filterParams.DateFrom.HasValue)
        {
            query = query.Where(l => l.CreatedAt >= filterParams.DateFrom.Value);
        }

        if (filterParams.DateTo.HasValue)
        {
            query = query.Where(l => l.CreatedAt <= filterParams.DateTo.Value);
        }

        var totalCount = await query.CountAsync(ct);

        // Sorting
        query = filterParams.SortBy?.ToLowerInvariant() switch
        {
            "customername" => filterParams.SortDescending
                ? query.OrderByDescending(l => l.CustomerName)
                : query.OrderBy(l => l.CustomerName),
            "status" => filterParams.SortDescending
                ? query.OrderByDescending(l => l.Status)
                : query.OrderBy(l => l.Status),
            "lastmessageat" => filterParams.SortDescending
                ? query.OrderByDescending(l => l.LastMessageAt)
                : query.OrderBy(l => l.LastMessageAt),
            _ => filterParams.SortDescending
                ? query.OrderByDescending(l => l.CreatedAt)
                : query.OrderBy(l => l.CreatedAt)
        };

        var pageNumber = Math.Max(1, filterParams.PageNumber);
        var pageSize = Math.Clamp(filterParams.PageSize, 1, 100);

        var items = await query
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var dtos = items.Select(MapToDto).ToList();
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        return new PaginatedResult<LeadDto>(
            Items: dtos,
            TotalCount: totalCount,
            PageNumber: pageNumber,
            PageSize: pageSize,
            TotalPages: totalPages
        );
    }

    public async Task<LeadDto?> GetLeadByIdAsync(Guid leadId, CancellationToken ct = default)
    {
        EnsureTenantContext();

        var lead = await _db.Leads
            .AsNoTracking()
            .Include(l => l.AssignedToUser)
            .FirstOrDefaultAsync(l => l.LeadId == leadId, ct);

        return lead != null ? MapToDto(lead) : null;
    }

    public async Task<LeadDto> CreateLeadAsync(
        CreateLeadRequest request,
        Guid? currentUserId,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        if (string.IsNullOrWhiteSpace(request.CustomerName))
        {
            throw new ArgumentException("Customer name is required.", nameof(request.CustomerName));
        }

        var companyId = _tenantContext.CurrentCompanyId!.Value;
        var normalizedPhone = string.IsNullOrWhiteSpace(request.PhoneNumber)
            ? null
            : request.PhoneNumber.Trim();

        // Employees can only own leads assigned to themselves: a lead they create is assigned to them.
        var assignedToUserId = request.AssignedToUserId;
        if (_tenantContext.RestrictedToUserId is Guid restrictedUserId)
        {
            if (assignedToUserId.HasValue && assignedToUserId.Value != restrictedUserId)
            {
                throw new UnauthorizedAccessException("Employees can only create leads assigned to themselves.");
            }
            assignedToUserId = restrictedUserId;
        }

        // Check phone uniqueness within the whole tenant (bypass the per-employee visibility filter,
        // otherwise a duplicate owned by a colleague would hit the unique index and surface as a 500).
        if (normalizedPhone != null)
        {
            var exists = await _db.Leads
                .IgnoreQueryFilters()
                .AnyAsync(l => l.CompanyId == companyId && l.PhoneNumber == normalizedPhone, ct);
            if (exists)
            {
                throw new InvalidOperationException($"A lead with phone number '{normalizedPhone}' already exists in your company.");
            }
        }

        // Verify assigned user belongs to this company
        if (assignedToUserId.HasValue)
        {
            var isMember = await _db.CompanyUsers.AnyAsync(cu =>
                cu.CompanyId == companyId &&
                cu.UserId == assignedToUserId.Value &&
                cu.IsActive, ct);

            if (!isMember)
            {
                throw new InvalidOperationException("The assigned user is not an active member of this company.");
            }
        }

        var now = DateTime.UtcNow;
        var lead = new Lead
        {
            CompanyId = companyId,
            CustomerName = request.CustomerName.Trim(),
            PhoneNumber = normalizedPhone,
            Source = request.Source,
            Status = LeadStatus.New,
            AssignedToUserId = assignedToUserId,
            FirstMessage = request.FirstMessage?.Trim(),
            LastMessage = request.FirstMessage?.Trim(),
            LastMessageAt = !string.IsNullOrWhiteSpace(request.FirstMessage) ? now : null,
            Version = 1,
            CreatedAt = now
        };

        await _db.Leads.AddAsync(lead, ct);

        // Record initial LeadCreated activity
        await _activityService.LogActivityAsync(
            lead.LeadId,
            ActivityActionType.LeadCreated,
            oldValue: null,
            newValue: lead.Status.ToString(),
            actorUserId: currentUserId,
            metadataJson: JsonSerializer.Serialize(new { source = lead.Source.ToString() }),
            ct: ct);

        // If assigned on creation, log Assigned activity
        if (lead.AssignedToUserId.HasValue)
        {
            var assignedUser = await _db.Users.FindAsync([lead.AssignedToUserId.Value], ct);
            await _activityService.LogActivityAsync(
                lead.LeadId,
                ActivityActionType.Assigned,
                oldValue: null,
                newValue: assignedUser?.FullName ?? lead.AssignedToUserId.Value.ToString(),
                actorUserId: currentUserId,
                ct: ct);
        }

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) when (normalizedPhone != null)
        {
            // Lost a race against a concurrent create with the same phone (unique index CompanyId+PhoneNumber).
            throw new InvalidOperationException($"A lead with phone number '{normalizedPhone}' already exists in your company.");
        }

        var createdDto = (await GetLeadByIdAsync(lead.LeadId, ct))!;
        await _notificationService.PublishLeadCreatedAsync(companyId, createdDto, ct);

        var latestActivities = await _activityService.GetActivitiesByLeadIdAsync(lead.LeadId, 1, ct);
        if (latestActivities.Count > 0)
        {
            await _notificationService.PublishLeadActivityAddedAsync(companyId, latestActivities[0], ct);
        }

        return createdDto;
    }

    public async Task<LeadDto> UpdateLeadAsync(
        Guid leadId,
        UpdateLeadRequest request,
        Guid? currentUserId,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        var lead = await _db.Leads
            .Include(l => l.AssignedToUser)
            .FirstOrDefaultAsync(l => l.LeadId == leadId, ct);

        if (lead == null)
        {
            throw new KeyNotFoundException($"Lead with ID '{leadId}' was not found.");
        }

        // Optimistic concurrency check
        if (lead.Version != request.ExpectedVersion)
        {
            throw new ConcurrencyConflictException(lead.LeadId, request.ExpectedVersion, lead.Version);
        }

        if (string.IsNullOrWhiteSpace(request.CustomerName))
        {
            throw new InvalidOperationException("Customer name is required.");
        }

        var normalizedPhone = string.IsNullOrWhiteSpace(request.PhoneNumber)
            ? null
            : request.PhoneNumber.Trim();

        // Check phone uniqueness if phone is changing
        if (normalizedPhone != null && normalizedPhone != lead.PhoneNumber)
        {
            var exists = await _db.Leads
                .IgnoreQueryFilters()
                .AnyAsync(l => l.CompanyId == lead.CompanyId && l.LeadId != leadId && l.PhoneNumber == normalizedPhone, ct);
            if (exists)
            {
                throw new InvalidOperationException($"A lead with phone number '{normalizedPhone}' already exists in your company.");
            }
        }

        // Check assignment change
        if (request.AssignedToUserId != lead.AssignedToUserId)
        {
            EnsureCanReassign();

            if (request.AssignedToUserId.HasValue)
            {
                var isMember = await _db.CompanyUsers.AnyAsync(cu =>
                    cu.CompanyId == _tenantContext.CurrentCompanyId!.Value &&
                    cu.UserId == request.AssignedToUserId.Value &&
                    cu.IsActive, ct);

                if (!isMember)
                {
                    throw new InvalidOperationException("The assigned user is not an active member of this company.");
                }
            }

            var oldAssigneeName = lead.AssignedToUser?.FullName;
            string? newAssigneeName = null;
            if (request.AssignedToUserId.HasValue)
            {
                var newUser = await _db.Users.FindAsync([request.AssignedToUserId.Value], ct);
                newAssigneeName = newUser?.FullName;
            }

            await _activityService.LogActivityAsync(
                lead.LeadId,
                ActivityActionType.Assigned,
                oldValue: oldAssigneeName,
                newValue: newAssigneeName,
                actorUserId: currentUserId,
                ct: ct);

            lead.AssignedToUserId = request.AssignedToUserId;
        }

        // Log field updates if customer name or phone changed
        var nameChanged = !string.Equals(lead.CustomerName, request.CustomerName.Trim(), StringComparison.Ordinal);
        var phoneChanged = !string.Equals(lead.PhoneNumber, normalizedPhone, StringComparison.Ordinal);

        if (nameChanged || phoneChanged)
        {
            await _activityService.LogActivityAsync(
                lead.LeadId,
                ActivityActionType.LeadUpdated,
                oldValue: $"{lead.CustomerName} | {lead.PhoneNumber ?? "none"}",
                newValue: $"{request.CustomerName.Trim()} | {normalizedPhone ?? "none"}",
                actorUserId: currentUserId,
                ct: ct);

            lead.CustomerName = request.CustomerName.Trim();
            lead.PhoneNumber = normalizedPhone;
        }

        lead.Version++;
        lead.UpdatedAt = DateTime.UtcNow;

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConcurrencyConflictException(lead.LeadId, request.ExpectedVersion, lead.Version);
        }
        catch (DbUpdateException) when (normalizedPhone != null)
        {
            throw new InvalidOperationException($"A lead with phone number '{normalizedPhone}' already exists in your company.");
        }

        var updatedDto = (await GetLeadByIdAsync(lead.LeadId, ct))!;
        await _notificationService.PublishLeadUpdatedAsync(lead.CompanyId, updatedDto, ct);

        var latestActivities = await _activityService.GetActivitiesByLeadIdAsync(lead.LeadId, 1, ct);
        if (latestActivities.Count > 0)
        {
            await _notificationService.PublishLeadActivityAddedAsync(lead.CompanyId, latestActivities[0], ct);
        }

        return updatedDto;
    }

    public async Task<LeadDto> UpdateLeadAssigneeAsync(
        Guid leadId,
        UpdateLeadAssigneeRequest request,
        Guid? currentUserId,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        var lead = await _db.Leads
            .Include(l => l.AssignedToUser)
            .FirstOrDefaultAsync(l => l.LeadId == leadId, ct);

        if (lead == null)
        {
            throw new KeyNotFoundException($"Lead with ID '{leadId}' was not found.");
        }

        if (lead.Version != request.ExpectedVersion)
        {
            throw new ConcurrencyConflictException(lead.LeadId, request.ExpectedVersion, lead.Version);
        }

        if (request.AssignedToUserId != lead.AssignedToUserId)
        {
            EnsureCanReassign();

            if (request.AssignedToUserId.HasValue)
            {
                var isMember = await _db.CompanyUsers.AnyAsync(cu =>
                    cu.CompanyId == _tenantContext.CurrentCompanyId!.Value &&
                    cu.UserId == request.AssignedToUserId.Value &&
                    cu.IsActive, ct);

                if (!isMember)
                {
                    throw new InvalidOperationException("The assigned user is not an active member of this company.");
                }
            }

            var oldAssigneeName = lead.AssignedToUser?.FullName;
            string? newAssigneeName = null;
            if (request.AssignedToUserId.HasValue)
            {
                var newUser = await _db.Users.FindAsync([request.AssignedToUserId.Value], ct);
                newAssigneeName = newUser?.FullName;
            }

            await _activityService.LogActivityAsync(
                lead.LeadId,
                ActivityActionType.Assigned,
                oldValue: oldAssigneeName,
                newValue: newAssigneeName,
                actorUserId: currentUserId,
                ct: ct);

            lead.AssignedToUserId = request.AssignedToUserId;
            lead.Version++;
            lead.UpdatedAt = DateTime.UtcNow;

            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new ConcurrencyConflictException(lead.LeadId, request.ExpectedVersion, lead.Version);
            }

            var updatedDto = (await GetLeadByIdAsync(lead.LeadId, ct))!;
            await _notificationService.PublishLeadUpdatedAsync(lead.CompanyId, updatedDto, ct);

            var latestActivities = await _activityService.GetActivitiesByLeadIdAsync(lead.LeadId, 1, ct);
            if (latestActivities.Count > 0)
            {
                await _notificationService.PublishLeadActivityAddedAsync(lead.CompanyId, latestActivities[0], ct);
            }

            return updatedDto;
        }

        return (await GetLeadByIdAsync(lead.LeadId, ct))!;
    }

    public async Task<LeadDto> UpdateLeadStatusAsync(
        Guid leadId,
        UpdateLeadStatusRequest request,
        Guid? currentUserId,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        var lead = await _db.Leads
            .Include(l => l.AssignedToUser)
            .FirstOrDefaultAsync(l => l.LeadId == leadId, ct);

        if (lead == null)
        {
            throw new KeyNotFoundException($"Lead with ID '{leadId}' was not found.");
        }

        // Optimistic concurrency check
        if (lead.Version != request.ExpectedVersion)
        {
            throw new ConcurrencyConflictException(lead.LeadId, request.ExpectedVersion, lead.Version);
        }

        // Idempotent: if target status is same, return without duplicate activity
        if (lead.Status == request.TargetStatus)
        {
            return MapToDto(lead);
        }

        var previousStatusEnum = lead.Status;
        var oldStatus = lead.Status.ToString();
        var targetStatus = request.TargetStatus.ToString();

        lead.Status = request.TargetStatus;
        lead.Version++;
        lead.UpdatedAt = DateTime.UtcNow;

        // Log single canonical status change activity
        var actionType = string.Equals(request.Source, "Kanban", StringComparison.OrdinalIgnoreCase)
            ? ActivityActionType.KanbanMoved
            : ActivityActionType.StatusChanged;

        await _activityService.LogActivityAsync(
            lead.LeadId,
            actionType,
            oldValue: oldStatus,
            newValue: targetStatus,
            actorUserId: currentUserId,
            metadataJson: JsonSerializer.Serialize(new { source = request.Source ?? "List" }),
            ct: ct);

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConcurrencyConflictException(lead.LeadId, request.ExpectedVersion, lead.Version);
        }

        var statusNotification = new LeadStatusChangedNotification(
            lead.LeadId,
            (int)previousStatusEnum,
            (int)request.TargetStatus,
            lead.Version,
            lead.AssignedToUser?.FullName,
            request.Source ?? "List",
            lead.UpdatedAt ?? DateTime.UtcNow);

        await _notificationService.PublishLeadStatusChangedAsync(lead.CompanyId, statusNotification, ct);

        var latestActivities = await _activityService.GetActivitiesByLeadIdAsync(lead.LeadId, 1, ct);
        if (latestActivities.Count > 0)
        {
            await _notificationService.PublishLeadActivityAddedAsync(lead.CompanyId, latestActivities[0], ct);
        }

        return (await GetLeadByIdAsync(lead.LeadId, ct))!;
    }

    private void EnsureCanReassign()
    {
        if (_tenantContext.RestrictedToUserId.HasValue)
        {
            throw new UnauthorizedAccessException("Employees cannot reassign leads. Ask a Company Admin to change the assignee.");
        }
    }

    private void EnsureTenantContext()
    {
        if (!_tenantContext.HasTenant)
        {
            throw new InvalidOperationException("Operation requires an active tenant context.");
        }
    }

    private static LeadDto MapToDto(Lead l) => new(
        Id: l.LeadId,
        CompanyId: l.CompanyId,
        CustomerName: l.CustomerName,
        PhoneNumber: l.PhoneNumber,
        WhatsAppUserId: l.WhatsAppUserId,
        Status: l.Status,
        Source: l.Source,
        AssignedToUserId: l.AssignedToUserId,
        AssignedToUserName: l.AssignedToUser?.FullName,
        FirstMessage: l.FirstMessage,
        LastMessage: l.LastMessage,
        LastMessageAt: l.LastMessageAt,
        Version: l.Version,
        CreatedAt: l.CreatedAt,
        UpdatedAt: l.UpdatedAt
    );
}

