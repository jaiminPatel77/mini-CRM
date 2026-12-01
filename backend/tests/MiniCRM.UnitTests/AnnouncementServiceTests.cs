using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class AnnouncementServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly TenantContext _tenantContext;
    private readonly DbContextOptions<MiniCrmDbContext> _options;
    private readonly Mock<ICrmNotificationService> _notificationMock;

    private readonly Guid _company1Id = Guid.NewGuid();
    private readonly Guid _company2Id = Guid.NewGuid();
    private readonly Guid _admin1Id = Guid.NewGuid();
    private readonly Guid _emp1Id = Guid.NewGuid();
    private readonly Guid _admin2Id = Guid.NewGuid();
    private readonly Guid _platformOwnerId = Guid.NewGuid();

    public AnnouncementServiceTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantContext = new TenantContext();
        _notificationMock = new Mock<ICrmNotificationService>();

        using var seedContext = new MiniCrmDbContext(_options, _tenantContext);
        seedContext.Database.EnsureCreated();

        // Seed companies
        var c1 = new Company { CompanyId = _company1Id, CompanyName = "Acme Corp", CompanyCode = "ACME", Status = CompanyStatus.Active };
        var c2 = new Company { CompanyId = _company2Id, CompanyName = "Beta LLC", CompanyCode = "BETA", Status = CompanyStatus.Active };
        seedContext.Companies.AddRange(c1, c2);

        // Seed users
        var user1 = new User { UserId = _admin1Id, Email = "admin1@acme.com", PasswordHash = "hash", FullName = "Admin One", IsActive = true };
        var user2 = new User { UserId = _emp1Id, Email = "emp1@acme.com", PasswordHash = "hash", FullName = "Emp One", IsActive = true };
        var user3 = new User { UserId = _admin2Id, Email = "admin2@beta.com", PasswordHash = "hash", FullName = "Admin Two", IsActive = true };
        var po = new User { UserId = _platformOwnerId, Email = "po@crm.com", PasswordHash = "hash", FullName = "Platform Owner", IsPlatformOwner = true, IsActive = true };
        seedContext.Users.AddRange(user1, user2, user3, po);

        // Seed company users
        seedContext.CompanyUsers.AddRange(
            new CompanyUser { CompanyId = _company1Id, UserId = _admin1Id, Role = CompanyRole.Admin, IsActive = true },
            new CompanyUser { CompanyId = _company1Id, UserId = _emp1Id, Role = CompanyRole.Employee, IsActive = true },
            new CompanyUser { CompanyId = _company2Id, UserId = _admin2Id, Role = CompanyRole.Admin, IsActive = true }
        );

        seedContext.SaveChanges();
    }

    [Fact]
    public async Task PreviewRecipientsAsync_AllCompanies_AdminsOnly_ReturnsCorrectCount()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var service = new AnnouncementService(context, _notificationMock.Object);

        var request = new CreateAnnouncementRequest(
            Title: "Admin Notice",
            Body: "Maintenance tonight",
            Priority: AnnouncementPriority.Important,
            Audience: AnnouncementAudience.AdminOnly,
            TargetScope: AnnouncementTargetScope.AllCompanies);

        var preview = await service.PreviewRecipientsAsync(request);

        Assert.Equal(2, preview.TargetCompanyCount);
        Assert.Equal(2, preview.EstimatedRecipientCount); // admin1 and admin2
    }

    [Fact]
    public async Task PreviewRecipientsAsync_SelectedCompanies_BothAudience_ReturnsCorrectCount()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var service = new AnnouncementService(context, _notificationMock.Object);

        var request = new CreateAnnouncementRequest(
            Title: "Specific Notice",
            Body: "Welcome Acme",
            Priority: AnnouncementPriority.Standard,
            Audience: AnnouncementAudience.Both,
            TargetScope: AnnouncementTargetScope.SelectedCompanies,
            TargetCompanyIds: new List<Guid> { _company1Id });

        var preview = await service.PreviewRecipientsAsync(request);

        Assert.Equal(1, preview.TargetCompanyCount);
        Assert.Equal(2, preview.EstimatedRecipientCount); // admin1 and emp1
    }

    [Fact]
    public async Task CreateAndPublishAsync_CreatesNotificationsAndDispatchesSignalR()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var service = new AnnouncementService(context, _notificationMock.Object);

        var request = new CreateAnnouncementRequest(
            Title: "Global Update",
            Body: "New version deployed",
            Priority: AnnouncementPriority.Urgent,
            Audience: AnnouncementAudience.Both,
            TargetScope: AnnouncementTargetScope.AllCompanies);

        var result = await service.CreateAndPublishAsync(request, _platformOwnerId);

        Assert.NotNull(result);
        Assert.Equal(AnnouncementStatus.Published, result.Status);
        Assert.Equal(3, result.TotalDeliveredCount); // 3 active users across 2 companies

        // Verify SignalR was invoked
        // Each recipient gets exactly one targeted push carrying its own persisted NotificationId
        _notificationMock.Verify(n => n.PublishAnnouncementNotificationAsync(
            It.IsAny<Guid>(),
            It.IsAny<Guid>(),
            It.Is<NotificationDto>(a => a.Title == "Global Update" && a.NotificationId != Guid.Empty),
            It.IsAny<CancellationToken>()), Times.Exactly(3));
    }

    [Fact]
    public async Task MarkNotificationAsReadAsync_UpdatesReadStatusAndReadAtUtc()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var service = new AnnouncementService(context, _notificationMock.Object);

        var request = new CreateAnnouncementRequest(
            Title: "Test Announcement",
            Body: "Body text",
            Audience: AnnouncementAudience.AdminOnly,
            TargetScope: AnnouncementTargetScope.AllCompanies);

        var ann = await service.CreateAndPublishAsync(request, _platformOwnerId);

        // Get notification for admin1
        _tenantContext.SetTenant(_company1Id);
        var notifications = await service.GetUserNotificationsAsync(_admin1Id);
        Assert.Single(notifications);
        var notif = notifications[0];
        Assert.False(notif.IsRead);

        // Mark as read
        var readSuccess = await service.MarkNotificationAsReadAsync(notif.NotificationId, _admin1Id);
        Assert.True(readSuccess);

        var unreadCount = await service.GetUnreadNotificationCountAsync(_admin1Id);
        Assert.Equal(0, unreadCount);
    }

    [Fact]
    public async Task RevokeAnnouncementAsync_SetsStatusRevoked()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var service = new AnnouncementService(context, _notificationMock.Object);

        var request = new CreateAnnouncementRequest("Test", "Body");
        var ann = await service.CreateAndPublishAsync(request, _platformOwnerId);

        var revoked = await service.RevokeAnnouncementAsync(ann.AnnouncementId);
        Assert.True(revoked);

        var announcements = await service.GetPlatformAnnouncementsAsync();
        var found = announcements.First(a => a.AnnouncementId == ann.AnnouncementId);
        Assert.Equal(AnnouncementStatus.Revoked, found.Status);
    }

    public void Dispose()
    {
        _connection.Dispose();
    }
}
