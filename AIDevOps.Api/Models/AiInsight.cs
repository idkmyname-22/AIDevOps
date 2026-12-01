namespace AIDevOps.Api.Models;

public class AiInsight
{
    public int Id { get; set; }
    public int BuildRunId { get; set; }
    public BuildRun? BuildRun { get; set; }

    public string DiagnosticModel { get; set; } = "llama3.2:latest";
    public string RootCause { get; set; } = string.Empty;
    public string Recommendation { get; set; } = string.Empty;
    public DateTime AnalyzedAt { get; set; } = DateTime.UtcNow;
}