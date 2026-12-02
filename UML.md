 # AIDevOps UML diagrams

These diagrams describe the current React frontend and ASP.NET Core API implementation.

## Application architecture

```mermaid
flowchart LR
    subgraph Frontend["React frontend"]
        App["App"]
        Tabs["Dashboard, Pipelines, Registry, Settings"]
        App --> Tabs
    end

    subgraph Backend["ASP.NET Core API"]
        Auth["AuthController"]
        Pipelines["PipelinesController"]
        Context["AppDbContext"]
        OllamaService["OllamaService"]
    end

    Database[("SQLite: aidevops.db")]
    Ollama["Local Ollama server"]

    App -->|"Auth and dashboard API requests"| Auth
    Tabs -->|"Pipeline, registry, and settings requests"| Pipelines
    Auth --> Context
    Pipelines --> Context
    Pipelines --> OllamaService
    Context --> Database
    OllamaService -->|"HTTP API"| Ollama
    Tabs -. "Some registry model actions" .-> Ollama
```

## Domain and service class diagram

```mermaid
classDiagram
    class AppDbContext {
        +DbSet~Pipeline~ Pipelines
        +DbSet~BuildRun~ BuildRuns
        +DbSet~AiInsight~ AiInsights
        +DbSet~Issue~ Issues
        +DbSet~PullRequest~ PullRequests
        +DbSet~User~ Users
    }

    class Pipeline {
        +int Id
        +string Name
        +string Environment
        +string ModelName
        +double Temperature
        +double MaxLatencySeconds
        +string ExpectedJsonSchema
        +bool IsActive
    }

    class BuildRun {
        +int Id
        +string RunCode
        +int PipelineId
        +string Status
        +string TriggeredBy
        +double DurationSeconds
        +string PromptInput
        +string RawOutput
        +bool IsValidJson
        +string ErrorMessage
        +DateTime CreatedAt
    }

    class AiInsight {
        +int Id
        +int BuildRunId
        +string DiagnosticModel
        +string RootCause
        +string Recommendation
        +DateTime AnalyzedAt
    }

    class Issue {
        +int Id
        +int PipelineId
        +string Title
        +string Severity
        +bool IsClosed
        +DateTime CreatedAt
    }

    class PullRequest {
        +int Id
        +int PipelineId
        +string Title
        +int PendingChangesCount
        +string Status
        +DateTime CreatedAt
    }

    class User {
        +int Id
        +string Username
        +string PasswordHash
        +DateTime CreatedAt
    }

    class PipelinesController {
        +GetAll()
        +RunPipeline(id, request)
        +GetRegistry()
        +GetSystemStats()
    }

    class AuthController {
        +Register(request)
        +Login(request)
    }

    class OllamaService {
        +GenerateAsync(model, prompt, temperature, requireJson)
        +DiagnoseFailureAsync()
        +GetLocalModelsAsync()
        +CheckHealthAsync()
        +PullModelAsync(model)
        +DeleteModelAsync(model)
    }

    AppDbContext ..> Pipeline : persists
    AppDbContext ..> BuildRun : persists
    AppDbContext ..> AiInsight : persists
    AppDbContext ..> Issue : persists
    AppDbContext ..> PullRequest : persists
    AppDbContext ..> User : persists

    Pipeline "1" --> "0..*" BuildRun : has
    Pipeline "1" --> "0..*" Issue : tracks
    Pipeline "1" --> "0..*" PullRequest : tracks
    BuildRun "1" --> "0..1" AiInsight : diagnosed by

    PipelinesController ..> AppDbContext : uses
    PipelinesController ..> OllamaService : uses
    AuthController ..> AppDbContext : uses
```

## Pipeline run sequence

```mermaid
sequenceDiagram
    actor User
    participant UI as React frontend
    participant API as PipelinesController
    participant DB as AppDbContext / SQLite
    participant Service as OllamaService
    participant Ollama as Local Ollama

    User->>UI: Start pipeline run
    UI->>API: POST /api/pipelines/{id}/run
    API->>DB: Load pipeline configuration
    DB-->>API: Pipeline
    API->>Service: GenerateAsync(model, prompt, options)
    Service->>Ollama: POST /api/generate
    Ollama-->>Service: Model response
    Service-->>API: Response, duration, status
    API->>DB: Save BuildRun
    alt Run failed or validation failed
        API->>Service: DiagnoseFailureAsync(...)
        Service->>Ollama: Generate diagnostic JSON
        Ollama-->>Service: Root cause and recommendation
        Service-->>API: Diagnosis
        API->>DB: Save AiInsight and Issue
    end
    API-->>UI: BuildRun result
    UI-->>User: Display run status
```
