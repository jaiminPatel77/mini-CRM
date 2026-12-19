using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Services;

public class JwtTokenService : IJwtTokenService
{
    private readonly IConfiguration _configuration;

    public JwtTokenService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public string GenerateAccessToken(User user, Guid? companyId, string? companyName, string role)
    {
        var signingKey = _configuration["Jwt:SigningKey"] ?? _configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(signingKey))
        {
            throw new InvalidOperationException("JWT signing key is not configured. Configure 'Jwt:SigningKey'.");
        }

        if (Encoding.UTF8.GetByteCount(signingKey) < 32)
        {
            throw new InvalidOperationException("JWT signing key is too weak. It must be at least 256 bits (32 bytes) in length.");
        }

        var issuer = _configuration["Jwt:Issuer"] ?? "MiniCRM.Api";
        var audience = _configuration["Jwt:Audience"] ?? "MiniCRM.Desktop";
        var expiryMinutesStr = _configuration["Jwt:ExpiryMinutes"] ?? "15";
        var expiryMinutes = int.TryParse(expiryMinutesStr, out var parsed) ? parsed : 15;

        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
            new(ClaimTypes.NameIdentifier, user.UserId.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(ClaimTypes.Email, user.Email),
            new(JwtRegisteredClaimNames.Name, user.FullName),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, role),
            new("role", role),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            // Checked on every request: a password change/reset or deactivation rotates the stamp and
            // immediately invalidates tokens issued before it.
            new(AuthClaimTypes.SecurityStamp, user.SecurityStamp.ToString("N"))
        };

        if (user.MustChangePassword)
        {
            claims.Add(new Claim(AuthClaimTypes.PasswordChangeRequired, "true"));
        }

        if (companyId.HasValue)
        {
            claims.Add(new Claim("company_id", companyId.Value.ToString()));
            claims.Add(new Claim("company_name", companyName ?? string.Empty));
        }

        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddMinutes(expiryMinutes),
            Issuer = issuer,
            Audience = audience,
            SigningCredentials = credentials
        };

        var handler = new JwtSecurityTokenHandler();
        var token = handler.CreateToken(tokenDescriptor);
        return handler.WriteToken(token);
    }
}

