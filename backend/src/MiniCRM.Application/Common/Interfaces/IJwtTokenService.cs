using MiniCRM.Domain.Entities;

namespace MiniCRM.Application.Common.Interfaces;

public interface IJwtTokenService
{
    string GenerateAccessToken(User user, Guid? companyId, string? companyName, string role);
}

