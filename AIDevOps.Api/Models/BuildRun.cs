namespace AIDevOps.Api.Models;

public class BuildRun
{
    public int Id { get; set; }
    public string RunCode { get; set; } = Guid.NewGuid().ToString("N")[..10];
    public int PipelineId { get; set; }
    public Pipeline? Pipeline { get; set; }

    public string Status { get; set; } = "RUNNING"; // PASSING, FAILED, RUNNING
    public string TriggeredBy { get; set; } = "Manual";
    public double DurationSeconds { get; set; }
    public string PromptInput { get; set; } = string.Empty;
    public string RawOutput { get; set; } = string.Empty;
    public bool IsValidJson { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public AiInsight? AiInsight { get; set; }
}