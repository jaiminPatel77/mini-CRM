namespace MiniCRM.Application.Comments.Models;

public record CommentDto(
    Guid CommentId,
    Guid LeadId,
    Guid AuthorUserId,
    string AuthorUserName,
    string Body,
    DateTime CreatedAt
);

public record CreateCommentRequest(string Body);

/// <summary>Company-wide (or, for Employees, assigned-leads-only) comment feed entry.</summary>
public record RecentCommentDto(
    Guid CommentId,
    Guid LeadId,
    string LeadCustomerName,
    Guid AuthorUserId,
    string AuthorUserName,
    string Body,
    DateTime CreatedAt
);

