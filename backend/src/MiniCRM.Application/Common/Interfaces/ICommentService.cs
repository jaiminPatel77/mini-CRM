using MiniCRM.Application.Comments.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface ICommentService
{
    Task<IReadOnlyList<CommentDto>> GetCommentsByLeadIdAsync(Guid leadId, int limit = 50, CancellationToken ct = default);
    Task<IReadOnlyList<RecentCommentDto>> GetRecentCommentsAsync(int limit = 50, CancellationToken ct = default);
    Task<CommentDto> CreateCommentAsync(Guid leadId, CreateCommentRequest request, Guid authorUserId, CancellationToken ct = default);
}

