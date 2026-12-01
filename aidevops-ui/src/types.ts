export interface AiInsight {
  id: number;
  buildRunId: number;
  diagnosticModel: string;
  rootCause: string;
  recommendation: string;
  createdAt?: string;
}

export interface BuildRun {
  id: number;
  runCode: string;
  pipelineId: number;
  status: 'PASSING' | 'FAILED' | 'RUNNING' | string;
  triggeredBy: string;
  durationSeconds: number;
  promptInput: string;
  rawOutput: string;
  isValidJson: boolean;
  errorMessage?: string | null;
  createdAt: string;
  aiInsight?: AiInsight | null;
}

export interface Issue {
  id: number;
  pipelineId: number;
  title: string;
  severity: string;
  isClosed: boolean;
  createdAt: string;
}

export interface PullRequest {
  id: number;
  pipelineId: number;
  title: string;
  status: string;
  createdAt: string;
}

export interface Pipeline {
  id: number;
  name: string;
  environment: string;
  modelName: string;
  temperature: number;
  maxLatencySeconds: number;
  buildRuns: BuildRun[];
  issues: Issue[];
  pullRequests: PullRequest[];
}

export interface OllamaModelInfo {
  name: string;
  sizeBytes: number;
  parameterSize: string;
  quantization: string;
  modifiedAt: string;
  assignedPipelines: string[];
}

export interface RegistryResponse {
  ollamaConnected: boolean;
  latencyMs: number;
  endpoint: string;
  models: OllamaModelInfo[];
  assignedPipelines: { id: number; name: string; modelName: string }[];
  storage: {
    usedModelBytes: number;
    diskTotalBytes: number;
    diskFreeBytes: number;
  };
}

export interface SystemStats {
  dbPath: string;
  dbSizeBytes: number;
  totalRuns: number;
  oldestEntry: string | null;
  closedIssuesCount: number;
  ollamaConnected: boolean;
  ollamaLatencyMs: number;
}