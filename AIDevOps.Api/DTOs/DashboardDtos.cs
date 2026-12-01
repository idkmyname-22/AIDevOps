namespace AIDevOps.Api.DTOs;

public record TriggerBuildRequest(
    string Prompt,
    bool RequireJson = false,
    string TriggeredBy = "Manual"
);

public record CreatePipelineRequest(
    string Name,
    string Environment,
    string ModelName,
    double Temperature = 0.2,
    double MaxLatencySeconds = 5.0
);