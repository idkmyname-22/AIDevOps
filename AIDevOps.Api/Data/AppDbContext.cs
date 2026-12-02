using AIDevOps.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AIDevOps.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Pipeline> Pipelines => Set<Pipeline>();
    public DbSet<BuildRun> BuildRuns => Set<BuildRun>();
    public DbSet<AiInsight> AiInsights => Set<AiInsight>();
    public DbSet<Issue> Issues => Set<Issue>();
    public DbSet<PullRequest> PullRequests => Set<PullRequest>();

    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<BuildRun>()
            .HasOne(b => b.AiInsight)
            .WithOne(a => a.BuildRun)
            .HasForeignKey<AiInsight>(a => a.BuildRunId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Pipeline>().HasData(
            new Pipeline { Id = 1, Name = "Project Alpha (RAG)", Environment = "DEV", ModelName = "nomic-embed-text:latest", Temperature = 0.2, MaxLatencySeconds = 5.0 },
            new Pipeline { Id = 2, Name = "Project Beta (JSON)", Environment = "STAGING", ModelName = "llama3.2:latest", Temperature = 0.8, MaxLatencySeconds = 5.0 },
            new Pipeline { Id = 3, Name = "Project Gamma (Prod)", Environment = "PRODUCTION", ModelName = "mistral:7b-instruct", Temperature = 0.1, MaxLatencySeconds = 5.0 }
        );
    }
}