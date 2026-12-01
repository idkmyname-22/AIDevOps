namespace AIDevOps.Api.Models;

public class PullRequest
{
    public int Id { get; set; }
    public int PipelineId { get; set; }
    public Pipeline? Pipeline { get; set; }

    public string Title { get; set; } = string.Empty;
    public int PendingChangesCount { get; set; } = 1;
    public string Status { get; set; } = "PENDING"; // PENDING, MERGED
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}