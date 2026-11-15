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

