using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class WhatsAppWebhookIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;
    private readonly string _configuredAppSecret = "MiniCrmMetaAppSecretDefault2026!";
    private readonly string _configuredVerifyToken = "MiniCrmMetaVerifyToken2026!";

    public WhatsAppWebhookIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        factory.EnsureDatabaseInitialized();
    }

    private string ComputeHmacSha256(byte[] body, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(body);
        return "sha256=" + Convert.ToHexString(hash).ToLowerInvariant();
    }

    private async Task<string> GetTokenAsync(string email, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email,
            password
        });

        response.EnsureSuccessStatusCode();
        var json = await response.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        return json.GetProperty("accessToken").GetString()!;
    }

    [Fact]
    public async Task GetWebhook_Verification_ReturnsExpectedChallenge()
    {
        var challenge = "99887766";
        var response = await _client.GetAsync($"/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.challenge={challenge}&hub.verify_token={_configuredVerifyToken}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var content = await response.Content.ReadAsStringAsync();
        Assert.Equal(challenge, content);
    }

    [Fact]
    public async Task GetWebhook_InvalidToken_ReturnsForbidden()
    {
        var response = await _client.GetAsync("/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.challenge=test&hub.verify_token=wrong_token");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task PostWebhook_InvalidSignature_ReturnsUnauthorized()
    {
        var payload = "{\"object\":\"whatsapp_business_account\"}";
        var content = new StringContent(payload, Encoding.UTF8, "application/json");
        content.Headers.Add("X-Hub-Signature-256", "sha256=invalidhex000000000000000000000000000000000000000000000000000000000000");

        var response = await _client.PostAsync("/api/v1/webhooks/whatsapp", content);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task PostWebhook_ValidPayload_EnqueuesAndProcessesEndToEnd()
    {
        // 1. Login as Platform Owner and create Company
        var platformToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", platformToken);

        var codeA = "WA" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compResponse = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "WhatsApp Test Corp",
            CompanyCode: codeA,
            AdminFullName: "WhatsApp Admin",
            AdminEmail: $"admin_{codeA.ToLower()}@watest.local",
            AdminPassword: "Garnet-Willow-Raft-35"
        ));
        compResponse.EnsureSuccessStatusCode();

        // 2. Login as Company Admin and register a WhatsApp account
        var adminToken = await GetTokenAsync($"admin_{codeA.ToLower()}@watest.local", "Garnet-Willow-Raft-35");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var phoneNumberId = "phone_" + Guid.NewGuid().ToString("N")[..8];
        var regResponse = await _client.PostAsJsonAsync("/api/v1/whatsapp/accounts", new RegisterWhatsAppAccountRequest(
            PhoneNumberId: phoneNumberId,
            WabaId: "waba_test_99",
            DisplayName: "Official Support",
            DisplayPhoneNumber: "+1555999000",
            AccessToken: "test_token"
        ));
        regResponse.EnsureSuccessStatusCode();

        // 3. Send incoming WhatsApp message webhook with HMAC-SHA256 signature
        var messageId1 = "wamid.INTEGRATION_01_" + Guid.NewGuid().ToString("N")[..6];
        var customerPhone = "1555" + Random.Shared.Next(1000000, 9999999);
        var webhookPayload = new WhatsAppWebhookPayload
        {
            Object = "whatsapp_business_account",
            Entry = new List<WhatsAppWebhookEntry>
            {
                new()
                {
                    Id = "waba_test_99",
                    Changes = new List<WhatsAppWebhookChange>
                    {
                        new()
                        {
                            Field = "messages",
                            Value = new WhatsAppWebhookValue
                            {
                                Metadata = new WhatsAppWebhookMetadata
                                {
                                    PhoneNumberId = phoneNumberId,
                                    DisplayPhoneNumber = "+1555999000"
                                },
                                Contacts = new List<WhatsAppWebhookContact>
                                {
                                    new()
                                    {
                                        WaId = customerPhone,
                                        Profile = new WhatsAppWebhookProfile { Name = "John Prospect" }
                                    }
                                },
                                Messages = new List<WhatsAppWebhookMessage>
                                {
                                    new()
                                    {
                                        Id = messageId1,
                                        From = customerPhone,
                                        Type = "text",
                                        Text = new WhatsAppTextMessage { Body = "Hi, I saw your product online." },
                                        Timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString()
                                    }
                                }
                            }
                        }
                    }
                }
            }
        };

        var rawJson = JsonSerializer.Serialize(webhookPayload);
        var rawBytes = Encoding.UTF8.GetBytes(rawJson);
        var validSignature = ComputeHmacSha256(rawBytes, _configuredAppSecret);

        // Clear auth headers for public webhook
        _client.DefaultRequestHeaders.Authorization = null;

        var webhookContent = new ByteArrayContent(rawBytes);
        webhookContent.Headers.ContentType = new MediaTypeHeaderValue("application/json");
        webhookContent.Headers.Add("X-Hub-Signature-256", validSignature);

        var postResponse = await _client.PostAsync("/api/v1/webhooks/whatsapp", webhookContent);
        Assert.Equal(HttpStatusCode.OK, postResponse.StatusCode);

        var postResult = await postResponse.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        Assert.Equal("received", postResult.GetProperty("status").GetString());
        var inboxId = postResult.GetProperty("inboxId").GetGuid();

        // 4. Trigger inbox processor to process the item
        using (var scope = _factory.Services.CreateScope())
        {
            var processor = scope.ServiceProvider.GetRequiredService<IWhatsAppInboxProcessor>();
            var processed = await processor.ProcessInboxItemAsync(inboxId);
            Assert.True(processed);
        }

        // 5. Query leads as Company Admin to verify auto-created lead
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var leadsResponse = await _client.GetFromJsonAsync<PaginatedResult<LeadDto>>($"/api/v1/leads?search={customerPhone}", _jsonOptions);
        Assert.NotNull(leadsResponse);
        Assert.Single(leadsResponse.Items);

        var lead = leadsResponse.Items[0];
        Assert.Equal("John Prospect", lead.CustomerName);
        Assert.Equal(customerPhone, lead.PhoneNumber);
        Assert.Equal(LeadStatus.New, lead.Status);
        Assert.Equal(LeadSource.WhatsApp, lead.Source);
        Assert.Equal("Hi, I saw your product online.", lead.FirstMessage);
        Assert.Equal("Hi, I saw your product online.", lead.LastMessage);

        // Verify messages for this lead
        var messagesResponse = await _client.GetFromJsonAsync<List<MessageDto>>($"/api/v1/leads/{lead.Id}/messages", _jsonOptions);
        Assert.NotNull(messagesResponse);
        Assert.Single(messagesResponse);
        Assert.Equal(messageId1, messagesResponse[0].WhatsAppMessageId);
        Assert.Equal("Hi, I saw your product online.", messagesResponse[0].MessageContent);
        Assert.Equal(MessageDirection.Inbound, messagesResponse[0].Direction);

        // 6. Update lead status to Contacted
        var updateStatusResponse = await _client.PatchAsJsonAsync($"/api/v1/leads/{lead.Id}/status", new UpdateLeadStatusRequest(
            TargetStatus: LeadStatus.Contacted,
            ExpectedVersion: lead.Version
        ));
        updateStatusResponse.EnsureSuccessStatusCode();

        // 7. Send second message from same customer
        var messageId2 = "wamid.INTEGRATION_02_" + Guid.NewGuid().ToString("N")[..6];
        var webhookPayload2 = new WhatsAppWebhookPayload
        {
            Object = "whatsapp_business_account",
            Entry = new List<WhatsAppWebhookEntry>
            {
                new()
                {
                    Id = "waba_test_99",
                    Changes = new List<WhatsAppWebhookChange>
                    {
                        new()
                        {
                            Field = "messages",
                            Value = new WhatsAppWebhookValue
                            {
                                Metadata = new WhatsAppWebhookMetadata
                                {
                                    PhoneNumberId = phoneNumberId,
                                    DisplayPhoneNumber = "+1555999000"
                                },
                                Contacts = new List<WhatsAppWebhookContact>
                                {
                                    new()
                                    {
                                        WaId = customerPhone,
                                        Profile = new WhatsAppWebhookProfile { Name = "John Prospect" }
                                    }
                                },
                                Messages = new List<WhatsAppWebhookMessage>
                                {
                                    new()
                                    {
                                        Id = messageId2,
                                        From = customerPhone,
                                        Type = "text",
                                        Text = new WhatsAppTextMessage { Body = "Can you send me a quote?" },
                                        Timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString()
                                    }
                                }
                            }
                        }
                    }
                }
            }
        };

        var rawBytes2 = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(webhookPayload2));
        var validSignature2 = ComputeHmacSha256(rawBytes2, _configuredAppSecret);

        _client.DefaultRequestHeaders.Authorization = null;
        var webhookContent2 = new ByteArrayContent(rawBytes2);
        webhookContent2.Headers.ContentType = new MediaTypeHeaderValue("application/json");
        webhookContent2.Headers.Add("X-Hub-Signature-256", validSignature2);

        var postResponse2 = await _client.PostAsync("/api/v1/webhooks/whatsapp", webhookContent2);
        Assert.Equal(HttpStatusCode.OK, postResponse2.StatusCode);
        var postResult2 = await postResponse2.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        var inboxId2 = postResult2.GetProperty("inboxId").GetGuid();

        using (var scope = _factory.Services.CreateScope())
        {
            var processor = scope.ServiceProvider.GetRequiredService<IWhatsAppInboxProcessor>();
            var processed2 = await processor.ProcessInboxItemAsync(inboxId2);
            Assert.True(processed2);
        }

        // 8. Verify status remained 'Contacted' and LastMessage updated
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var refreshedLead = await _client.GetFromJsonAsync<LeadDto>($"/api/v1/leads/{lead.Id}", _jsonOptions);
        Assert.NotNull(refreshedLead);
        Assert.Equal(LeadStatus.Contacted, refreshedLead.Status); // Preserved!
        Assert.Equal("Can you send me a quote?", refreshedLead.LastMessage);

        var allMessages = await _client.GetFromJsonAsync<List<MessageDto>>($"/api/v1/leads/{lead.Id}/messages", _jsonOptions);
        Assert.NotNull(allMessages);
        Assert.Equal(2, allMessages.Count);
    }
}
