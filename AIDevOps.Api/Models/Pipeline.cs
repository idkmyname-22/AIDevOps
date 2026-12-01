namespace AIDevOps.Api.Models;

public class Pipeline
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Environment { get; set; } = "DEV"; // t.ex. DEV, STAGING, PRODUCTION
    public string ModelName { get; set; } = "llama3.2:latest";
    public double Temperature { get; set; } = 0.2;
    public double MaxLatencySeconds { get; set; } = 5.0;
    public string ExpectedJsonSchema { get; set; } = "{}";
    public bool IsActive { get; set; } = true;

    public ICollection<BuildRun> BuildRuns { get; set; } = new List<BuildRun>();
    public ICollection<Issue> Issues { get; set; } = new List<Issue>();
    public ICollection<PullRequest> PullRequests { get; set; } = new List<PullRequest>();
}