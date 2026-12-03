using System.Text.Json;
using AIDevOps.Api.Data;
using AIDevOps.Api.Hubs;
using AIDevOps.Api.Models;
using AIDevOps.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace AIDevOps.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PipelinesController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly OllamaService _ollama;
    private readonly IHubContext<PipelineHub> _hub;

    public PipelinesController(AppDbContext db, OllamaService ollama, IHubContext<PipelineHub> hub)
    {
        _db = db;
        _ollama = ollama;
        _hub = hub;
    }

    // GET: api/pipelines
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var pipelines = await _db.Pipelines
            .Include(p => p.BuildRuns)
                .ThenInclude(b => b.AiInsight)
            .Include(p => p.Issues)
            .Include(p => p.PullRequests)
            .AsSplitQuery()
            .ToListAsync();

        foreach (var p in pipelines)
        {
            p.BuildRuns = p.BuildRuns.OrderByDescending(b => b.CreatedAt).Take(10).ToList();
            p.Issues = p.Issues.Where(i => !i.IsClosed).ToList();
            p.PullRequests = p.PullRequests.Where(pr => pr.Status == "PENDING").ToList();
        }

        return Ok(pipelines);
    }

    // GET: api/pipelines/models
    [HttpGet("models")]
    public async Task<IActionResult> GetModels()
    {
        var models = await _ollama.GetLocalModelsAsync();
        return Ok(models);
    }

    // POST: api/pipelines
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreatePipelineDto dto)
    {
        var pipeline = new Pipeline
        {
            Name = dto.Name,
            Environment = string.IsNullOrWhiteSpace(dto.Environment) ? "DEV" : dto.Environment,
            ModelName = string.IsNullOrWhiteSpace(dto.ModelName) ? "llama3.2:latest" : dto.ModelName,
            Temperature = dto.Temperature,
            MaxLatencySeconds = dto.MaxLatencySeconds
        };

        _db.Pipelines.Add(pipeline);
        await _db.SaveChangesAsync();

        await _hub.Clients.All.SendAsync("DataUpdated");

        return CreatedAtAction(nameof(GetAll), new { id = pipeline.Id }, pipeline);
    }

    // PUT / PATCH: api/pipelines/{id} (AI Config i Pipelines-vyn)
    [HttpPut("{id}")]
    [HttpPatch("{id}")]
    public async Task<IActionResult> UpdateConfig(int id, [FromBody] UpdatePipelineConfigDto dto)
    {
        var pipeline = await _db.Pipelines.FindAsync(id);
        if (pipeline == null)
            return NotFound(new { error = $"Pipeline with id {id} not found." });

        if (!string.IsNullOrWhiteSpace(dto.ModelName)) pipeline.ModelName = dto.ModelName;
        if (dto.Temperature.HasValue) pipeline.Temperature = dto.Temperature.Value;
        if (dto.MaxLatencySeconds.HasValue) pipeline.MaxLatencySeconds = dto.MaxLatencySeconds.Value;

        await _db.SaveChangesAsync();
        await _hub.Clients.All.SendAsync("DataUpdated");

        return Ok(pipeline);
    }

    // DELETE: api/pipelines/{id}
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeletePipeline(int id)
    {
        var pipeline = await _db.Pipelines
            .Include(p => p.BuildRuns)
                .ThenInclude(b => b.AiInsight)
            .Include(p => p.Issues)
            .Include(p => p.PullRequests)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (pipeline == null)
            return NotFound(new { error = $"Pipeline with id {id} not found." });

        var insights = pipeline.BuildRuns
            .Where(b => b.AiInsight != null)
            .Select(b => b.AiInsight!)
            .ToList();

        if (insights.Count > 0)
            _db.AiInsights.RemoveRange(insights);

        if (pipeline.BuildRuns.Count > 0)
            _db.BuildRuns.RemoveRange(pipeline.BuildRuns);

        if (pipeline.Issues.Count > 0)
            _db.Issues.RemoveRange(pipeline.Issues);

        if (pipeline.PullRequests.Count > 0)
            _db.PullRequests.RemoveRange(pipeline.PullRequests);

        _db.Pipelines.Remove(pipeline);
        await _db.SaveChangesAsync();
        await _hub.Clients.All.SendAsync("DataUpdated");

        return NoContent();
    }

    // DELETE: api/pipelines/issues/{id} eller api/issues/{id} (Solved-knappen)
    [HttpDelete("issues/{id}")]
    [HttpDelete("~/api/issues/{id}")]
    public async Task<IActionResult> DeleteIssue(int id)
    {
        var issue = await _db.Issues.FindAsync(id);
        if (issue == null)
            return NotFound(new { error = $"Issue with id {id} not found." });

        _db.Issues.Remove(issue);
        await _db.SaveChangesAsync();
        await _hub.Clients.All.SendAsync("DataUpdated");

        return NoContent();
    }

    // POST: api/pipelines/{id}/run
    [HttpPost("{id}/run")]
    public async Task<IActionResult> RunPipeline(int id, [FromBody] TriggerRunDto dto)
    {
        var pipeline = await _db.Pipelines.FindAsync(id);
        if (pipeline == null)
            return NotFound(new { error = $"Pipeline with id {id} not found." });

        // Meddela alla anslutna enheter direkt att en körning har startat
        await _hub.Clients.All.SendAsync("RunStarted", id);

        var result = await _ollama.GenerateAsync(
            pipeline.ModelName,
            dto.Prompt,
            pipeline.Temperature,
            dto.RequireJson
        );

        bool isValidJson = false;
        if (!string.IsNullOrWhiteSpace(result.Response))
        {
            try
            {
                using var _ = JsonDocument.Parse(result.Response);
                isValidJson = true;
            }
            catch
            {
                isValidJson = false;
            }
        }

        string? failureReason = result.ErrorMessage;
        if (failureReason == null && dto.RequireJson && !isValidJson)
        {
            failureReason = "Output failed strict JSON schema validation.";
        }
        else if (failureReason == null && result.DurationSeconds > pipeline.MaxLatencySeconds)
        {
            failureReason = $"Latency threshold exceeded ({result.DurationSeconds}s > {pipeline.MaxLatencySeconds}s).";
        }

        bool passed = result.Success && failureReason == null;

        var buildRun = new BuildRun
        {
            RunCode = $"RUN-{DateTime.UtcNow:HHmmss}-{Random.Shared.Next(100, 999)}",
            PipelineId = pipeline.Id,
            Status = passed ? "PASSING" : "FAILED",
            TriggeredBy = string.IsNullOrWhiteSpace(dto.TriggeredBy) ? "Control Center" : dto.TriggeredBy,
            DurationSeconds = result.DurationSeconds,
            PromptInput = dto.Prompt,
            RawOutput = result.Response,
            IsValidJson = isValidJson,
            ErrorMessage = failureReason,
            CreatedAt = DateTime.UtcNow
        };

        _db.BuildRuns.Add(buildRun);
        await _db.SaveChangesAsync();

        // Automatisk AI Root-Cause Diagnostics & Issue-skapande vid misslyckad körning
        if (!passed)
        {
            var diagnosis = await _ollama.DiagnoseFailureAsync(
                pipeline.ModelName,
                pipeline.Name,
                pipeline.ModelName,
                pipeline.Temperature,
                failureReason ?? "Unknown failure",
                result.Response
            );

            var insight = new AiInsight
            {
                BuildRunId = buildRun.Id,
                DiagnosticModel = pipeline.ModelName,
                RootCause = diagnosis.RootCause,
                Recommendation = diagnosis.Recommendation
            };

            var issue = new Issue
            {
                PipelineId = pipeline.Id,
                Title = $"{buildRun.RunCode}: {failureReason}",
                Severity = "CRITICAL",
                IsClosed = false,
                CreatedAt = DateTime.UtcNow
            };

            _db.AiInsights.Add(insight);
            _db.Issues.Add(issue);
            await _db.SaveChangesAsync();

            buildRun.AiInsight = insight;
        }

        // Meddela alla anslutna enheter att körningen är klar och ny data finns
        await _hub.Clients.All.SendAsync("DataUpdated");

        return Ok(buildRun);
    }

    // GET: api/pipelines/registry (Model Registry från Ollama + SQLite)
    [HttpGet("registry")]
    public async Task<IActionResult> GetRegistry()
    {
        var models = await _ollama.GetDetailedModelsAsync();
        var pipelines = await _db.Pipelines.ToListAsync();
        var health = await _ollama.CheckHealthAsync();

        var totalBytes = models.Sum(m => (long)m.GetType().GetProperty("sizeBytes")!.GetValue(m)!);
        var drive = new DriveInfo(Directory.GetCurrentDirectory());

        return Ok(new
        {
            ollamaConnected = health.IsConnected,
            latencyMs = health.LatencyMs,
            endpoint = "localhost:11434",
            models,
            assignedPipelines = pipelines.Select(p => new { p.Id, p.Name, p.ModelName }),
            storage = new
            {
                usedModelBytes = totalBytes,
                diskTotalBytes = drive.TotalSize,
                diskFreeBytes = drive.AvailableFreeSpace
            }
        });
    }

    // POST: api/pipelines/registry/pull
    [HttpPost("registry/pull")]
    public async Task<IActionResult> PullModel([FromBody] ModelActionDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.ModelName)) return BadRequest("ModelName required");
        var ok = await _ollama.PullModelAsync(dto.ModelName);
        if (!ok) return StatusCode(502, "Ollama pull failed");

        await _hub.Clients.All.SendAsync("DataUpdated");
        return Ok(new { pulled = dto.ModelName });
    }

    // DELETE: api/pipelines/registry/{modelName}
    [HttpDelete("registry/{modelName}")]
    public async Task<IActionResult> DeleteModel(string modelName)
    {
        var ok = await _ollama.DeleteModelAsync(Uri.UnescapeDataString(modelName));
        if (!ok) return StatusCode(502, "Ollama delete failed");

        await _hub.Clients.All.SendAsync("DataUpdated");
        return Ok();
    }

    // GET: api/pipelines/system-stats (Settings-vyn)
    [HttpGet("system-stats")]
    public async Task<IActionResult> GetSystemStats()
    {
        var dbPath = Path.GetFullPath("aidevops.db");
        long dbBytes = System.IO.File.Exists(dbPath) ? new FileInfo(dbPath).Length : 0;
        var totalRuns = await _db.BuildRuns.CountAsync();
        var oldestRun = await _db.BuildRuns
            .OrderBy(b => b.CreatedAt)
            .Select(b => (DateTime?)b.CreatedAt)
            .FirstOrDefaultAsync();
        var closedIssues = await _db.Issues.CountAsync(i => i.IsClosed);
        var health = await _ollama.CheckHealthAsync();

        return Ok(new
        {
            dbPath = "./aidevops.db",
            dbSizeBytes = dbBytes,
            totalRuns,
            oldestEntry = oldestRun,
            closedIssuesCount = closedIssues,
            ollamaConnected = health.IsConnected,
            ollamaLatencyMs = health.LatencyMs
        });
    }

    // DELETE: api/pipelines/system-stats/purge
    [HttpDelete("system-stats/purge")]
    public async Task<IActionResult> PurgeOldRuns([FromQuery] int olderThanDays = 30)
    {
        var cutoff = DateTime.UtcNow.AddDays(-olderThanDays);
        var oldRuns = await _db.BuildRuns.Where(b => b.CreatedAt < cutoff).ToListAsync();
        _db.BuildRuns.RemoveRange(oldRuns);
        await _db.SaveChangesAsync();

        await _hub.Clients.All.SendAsync("DataUpdated");
        return Ok(new { deleted = oldRuns.Count });
    }
}

public record CreatePipelineDto(
    string Name,
    string Environment,
    string ModelName,
    double Temperature,
    double MaxLatencySeconds
);

public record TriggerRunDto(
    string Prompt,
    bool RequireJson = true,
    string? TriggeredBy = null
);

public record UpdatePipelineConfigDto(string? ModelName, double? Temperature, double? MaxLatencySeconds);
public record ModelActionDto(string ModelName);