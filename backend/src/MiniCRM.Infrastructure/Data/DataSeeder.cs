using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Infrastructure.Data;

public class DataSeeder
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DataSeeder> _logger;

    public DataSeeder(
        MiniCrmDbContext dbContext,
        IPasswordHasherService passwordHasher,
        IConfiguration configuration,
        ILogger<DataSeeder> logger)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SeedAsync(CancellationToken ct = default)
    {
        var environment = _configuration["ASPNETCORE_ENVIRONMENT"] ?? "Production";
        var isDevelopmentOrTesting = environment.Equals("Development", StringComparison.OrdinalIgnoreCase) ||
                                     environment.Equals("Testing", StringComparison.OrdinalIgnoreCase);

        var seedDemoFixtures = _configuration.GetValue<bool>("SeedDemoFixtures", isDevelopmentOrTesting);

        // 1. Seed Platform Owner
        var platformOwnerEmail = _configuration["PlatformOwner:Email"];
        var platformOwnerPassword = _configuration["PlatformOwner:Password"];
        var platformOwnerName = _configuration["PlatformOwner:FullName"] ?? "Platform SuperAdmin";

        if (string.IsNullOrWhiteSpace(platformOwnerEmail) || string.IsNullOrWhiteSpace(platformOwnerPassword))
        {
            if (isDevelopmentOrTesting)
            {
                platformOwnerEmail = "platform.owner@minicrm.local";
                platformOwnerPassword = "Platform@Admin123!";
            }
            else
            {
                _logger.LogWarning("PlatformOwner credentials not specified in configuration. Skipping automatic default PlatformOwner seeding in {Environment}.", environment);
            }
        }

        if (!string.IsNullOrWhiteSpace(platformOwnerEmail) && !string.IsNullOrWhiteSpace(platformOwnerPassword))
        {
            var exists = await _dbContext.Users
                .IgnoreQueryFilters()
                .AnyAsync(u => u.Email.ToLower() == platformOwnerEmail.ToLower(), ct);

            if (!exists)
            {
                var user = new User
                {
                    UserId = Guid.NewGuid(),
                    FullName = platformOwnerName,
                    Email = platformOwnerEmail.ToLower(),
                    IsPlatformOwner = true,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                };
                user.PasswordHash = _passwordHasher.HashPassword(user, platformOwnerPassword);

                _dbContext.Users.Add(user);
                await _dbContext.SaveChangesAsync(ct);
                _logger.LogInformation("Seeded PlatformOwner user: {Email}", platformOwnerEmail);
            }
        }

        // 2. Seed Company A (Acme Corp) and Company B (Beta Corp) test fixtures for real GUI testing
        if (!seedDemoFixtures)
        {
            _logger.LogInformation("Skipping demo fixture seeding (SeedDemoFixtures is false in {Environment}).", environment);
            return;
        }

        var companyAExists = await _dbContext.Companies
            .IgnoreQueryFilters()
            .AnyAsync(c => c.CompanyCode == "ACME", ct);

        if (!companyAExists)
        {
            var companyA = new Company
            {
                CompanyId = Guid.NewGuid(),
                CompanyName = "Acme Corp",
                CompanyCode = "ACME",
                Status = CompanyStatus.Active,
                CreatedAt = DateTime.UtcNow
            };
            _dbContext.Companies.Add(companyA);

            // Admin A
            var adminA = new User
            {
                UserId = Guid.NewGuid(),
                FullName = "Alice Admin",
                Email = "admin@acme.com",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            adminA.PasswordHash = _passwordHasher.HashPassword(adminA, "Admin@Password123!");
            _dbContext.Users.Add(adminA);

            _dbContext.CompanyUsers.Add(new CompanyUser
            {
                CompanyUserId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                UserId = adminA.UserId,
                Role = CompanyRole.Admin,
                IsActive = true,
                JoinedAt = DateTime.UtcNow
            });

            _dbContext.CompanyUserLimits.Add(new CompanyUserLimits
            {
                LimitId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                MaxAdmins = 2,
                MaxEmployees = 10,
                CreatedAt = DateTime.UtcNow
            });

            // Employee A
            var empA = new User
            {
                UserId = Guid.NewGuid(),
                FullName = "Edward Employee",
                Email = "employee@acme.com",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            empA.PasswordHash = _passwordHasher.HashPassword(empA, "Employee@Password123!");
            _dbContext.Users.Add(empA);

            _dbContext.CompanyUsers.Add(new CompanyUser
            {
                CompanyUserId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                UserId = empA.UserId,
                Role = CompanyRole.Employee,
                IsActive = true,
                JoinedAt = DateTime.UtcNow
            });

            // WhatsApp Account A
            var waAccountA = new WhatsAppAccount
            {
                WhatsAppAccountId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                WabaId = "WABA_ACME_001",
                PhoneNumberId = "PHONE_ACME_001",
                DisplayName = "Acme Customer Care",
                DisplayPhoneNumber = "+15551234567",
                Status = WhatsAppAccountStatus.Active,
                CreatedAt = DateTime.UtcNow
            };
            _dbContext.WhatsAppAccounts.Add(waAccountA);

            // Leads in all 6 statuses
            var leadNew = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                WhatsAppAccountId = waAccountA.WhatsAppAccountId,
                CustomerName = "Sarah Jenkins",
                PhoneNumber = "+15551110001",
                Status = LeadStatus.New,
                Source = LeadSource.WhatsApp,
                FirstMessage = "Hello, can I get enterprise pricing?",
                LastMessage = "Hello, can I get enterprise pricing?",
                LastMessageAt = DateTime.UtcNow.AddMinutes(-45),
                CreatedAt = DateTime.UtcNow.AddHours(-2),
                Version = 1
            };
            _dbContext.Leads.Add(leadNew);

            var leadContacted = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                WhatsAppAccountId = waAccountA.WhatsAppAccountId,
                CustomerName = "Robert Miller",
                PhoneNumber = "+15551110002",
                Status = LeadStatus.Contacted,
                Source = LeadSource.WhatsApp,
                FirstMessage = "Need a demo for 50 agents",
                LastMessage = "We called back and sent the initial brochure",
                LastMessageAt = DateTime.UtcNow.AddHours(-1),
                CreatedAt = DateTime.UtcNow.AddHours(-5),
                AssignedToUserId = empA.UserId,
                Version = 1
            };
            _dbContext.Leads.Add(leadContacted);

            var leadInterested = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                CustomerName = "TechCorp Logistics",
                PhoneNumber = "+15551110003",
                Status = LeadStatus.Interested,
                Source = LeadSource.Manual,
                FirstMessage = "Inbound enquiry from website contact form",
                LastMessage = "Requested contract draft",
                LastMessageAt = DateTime.UtcNow.AddHours(-3),
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                AssignedToUserId = empA.UserId,
                Version = 1
            };
            _dbContext.Leads.Add(leadInterested);

            var leadReview = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                CustomerName = "Global Traders Ltd",
                PhoneNumber = "+15551110004",
                Status = LeadStatus.FollowUp,
                Source = LeadSource.Manual,
                FirstMessage = "Partnership discussion",
                LastMessage = "Follow-up meeting scheduled for Friday",
                LastMessageAt = DateTime.UtcNow.AddHours(-12),
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                AssignedToUserId = adminA.UserId,
                Version = 1
            };
            _dbContext.Leads.Add(leadReview);

            var leadWon = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                CustomerName = "Pinnacle Solutions",
                PhoneNumber = "+15551110005",
                Status = LeadStatus.Converted,
                Source = LeadSource.WhatsApp,
                FirstMessage = "Signed agreement delivered",
                LastMessage = "Signed agreement delivered",
                LastMessageAt = DateTime.UtcNow.AddDays(-1),
                CreatedAt = DateTime.UtcNow.AddDays(-5),
                AssignedToUserId = empA.UserId,
                Version = 1
            };
            _dbContext.Leads.Add(leadWon);

            var leadLost = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                CustomerName = "Budget Mart",
                PhoneNumber = "+15551110006",
                Status = LeadStatus.NotInterested,
                Source = LeadSource.WhatsApp,
                FirstMessage = "Looking for free plan only",
                LastMessage = "Declined paid subscription tier",
                LastMessageAt = DateTime.UtcNow.AddDays(-3),
                CreatedAt = DateTime.UtcNow.AddDays(-7),
                Version = 1
            };
            _dbContext.Leads.Add(leadLost);

            // Comments and activities on leadNew
            _dbContext.LeadComments.Add(new LeadComment
            {
                CommentId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                LeadId = leadNew.LeadId,
                AuthorUserId = adminA.UserId,
                Body = "High priority lead from direct marketing campaign.",
                CreatedAt = DateTime.UtcNow.AddMinutes(-30)
            });

            _dbContext.LeadActivities.Add(new LeadActivity
            {
                ActivityId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                LeadId = leadNew.LeadId,
                ActionType = ActivityActionType.LeadCreated,
                NewValue = "Sarah Jenkins",
                CreatedAt = DateTime.UtcNow.AddHours(-2)
            });

            // Activity on leadContacted
            _dbContext.LeadActivities.Add(new LeadActivity
            {
                ActivityId = Guid.NewGuid(),
                CompanyId = companyA.CompanyId,
                LeadId = leadContacted.LeadId,
                ActionType = ActivityActionType.StatusChanged,
                OldValue = "New",
                NewValue = "Contacted",
                ActorUserId = empA.UserId,
                CreatedAt = DateTime.UtcNow.AddHours(-1)
            });

            // Company B (Beta Corp)
            var companyB = new Company
            {
                CompanyId = Guid.NewGuid(),
                CompanyName = "Beta Industries",
                CompanyCode = "BETA",
                Status = CompanyStatus.Active,
                CreatedAt = DateTime.UtcNow
            };
            _dbContext.Companies.Add(companyB);

            var adminB = new User
            {
                UserId = Guid.NewGuid(),
                FullName = "Bob Beta Admin",
                Email = "admin@beta.com",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            adminB.PasswordHash = _passwordHasher.HashPassword(adminB, "Admin@Password123!");
            _dbContext.Users.Add(adminB);

            _dbContext.CompanyUsers.Add(new CompanyUser
            {
                CompanyUserId = Guid.NewGuid(),
                CompanyId = companyB.CompanyId,
                UserId = adminB.UserId,
                Role = CompanyRole.Admin,
                IsActive = true,
                JoinedAt = DateTime.UtcNow
            });

            _dbContext.CompanyUserLimits.Add(new CompanyUserLimits
            {
                LimitId = Guid.NewGuid(),
                CompanyId = companyB.CompanyId,
                MaxAdmins = 1,
                MaxEmployees = 5,
                CreatedAt = DateTime.UtcNow
            });

            var waAccountB = new WhatsAppAccount
            {
                WhatsAppAccountId = Guid.NewGuid(),
                CompanyId = companyB.CompanyId,
                WabaId = "WABA_BETA_001",
                PhoneNumberId = "PHONE_BETA_001",
                DisplayName = "Beta Care",
                DisplayPhoneNumber = "+15559876543",
                Status = WhatsAppAccountStatus.Active,
                CreatedAt = DateTime.UtcNow
            };
            _dbContext.WhatsAppAccounts.Add(waAccountB);

            var leadBeta = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyB.CompanyId,
                WhatsAppAccountId = waAccountB.WhatsAppAccountId,
                CustomerName = "Beta Private Client",
                PhoneNumber = "+15559990001",
                Status = LeadStatus.New,
                Source = LeadSource.WhatsApp,
                FirstMessage = "Confidential Beta enquiry",
                LastMessage = "Confidential Beta enquiry",
                LastMessageAt = DateTime.UtcNow.AddHours(-1),
                CreatedAt = DateTime.UtcNow.AddHours(-2),
                Version = 1
            };
            _dbContext.Leads.Add(leadBeta);

            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Seeded Company A (Acme Corp) and Company B (Beta Industries) test data.");
        }

        // 3. Seed Welcome Announcement & User Notifications
        var announcementExists = await _dbContext.Announcements
            .IgnoreQueryFilters()
            .AnyAsync(ct);

        if (!announcementExists)
        {
            var owner = await _dbContext.Users.IgnoreQueryFilters().FirstOrDefaultAsync(u => u.IsPlatformOwner, ct);
            if (owner != null)
            {
                var welcomeAnnouncement = new Announcement
                {
                    AnnouncementId = Guid.NewGuid(),
                    Title = "Welcome to Mini CRM 2026 Enterprise Edition",
                    Body = "System operational notice: Per-company user seat controls and real-time operational notifications are now fully active across all tenant environments.",
                    Priority = AnnouncementPriority.Important,
                    Audience = AnnouncementAudience.Both,
                    TargetScope = AnnouncementTargetScope.AllCompanies,
                    CreatedByUserId = owner.UserId,
                    PublishedAt = DateTime.UtcNow,
                    Status = AnnouncementStatus.Published,
                    CreatedAt = DateTime.UtcNow
                };
                _dbContext.Announcements.Add(welcomeAnnouncement);

                var allUsers = await _dbContext.CompanyUsers
                    .IgnoreQueryFilters()
                    .Where(cu => cu.IsActive)
                    .ToListAsync(ct);

                foreach (var cu in allUsers)
                {
                    _dbContext.UserNotifications.Add(new UserNotification
                    {
                        NotificationId = Guid.NewGuid(),
                        AnnouncementId = welcomeAnnouncement.AnnouncementId,
                        UserId = cu.UserId,
                        CompanyId = cu.CompanyId,
                        IsRead = false,
                        CreatedAt = DateTime.UtcNow
                    });
                }

                await _dbContext.SaveChangesAsync(ct);
                _logger.LogInformation("Seeded initial platform announcement and user notifications.");
            }
        }
    }
}
