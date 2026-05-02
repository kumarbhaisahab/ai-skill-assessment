export interface UserInfo {
  id: string;
  firebaseUid: string;
  email: string;
  username: string;
  displayName?: string | null;
  bio?: string | null;
  role: "candidate" | "recruiter";
}

export interface ChallengeInfo {
  id: string;
  slug: string;
  title: string;
  description: string;
  starterCode: string;
  language: string;
  difficulty: string;
  category: string;
  benchmarkConfig?: BenchmarkConfig | null;
}

export interface SessionInfo {
  id: string;
  userId: string;
  challengeId: string;
  containerId?: string;
  selectedModel: string;
  startTime: string;
  endTime?: string;
  approxPromptTokens?: number;
  approxResponseTokens?: number;
  benchmarkScore?: number;
  qualityScore?: number;
  speedScore?: number;
  efficiencyScore?: number;
  overallScore?: number;
  challenge?: ChallengeInfo;
  user?: UserInfo;
}

export interface PromptLogInfo {
  id: string;
  sessionId: string;
  prompt: string;
  response: string;
  model?: string | null;
  approxPromptTokens?: number;
  approxResponseTokens?: number;
  timestamp: string;
}

export interface CodeSnapshotInfo {
  id: string;
  sessionId: string;
  code: string;
  filename: string;
  timestamp: string;
}

export interface CommandLogInfo {
  id: string;
  sessionId: string;
  command: string;
  output: string;
  exitCode?: number;
  timestamp: string;
}

export interface BenchmarkConfig {
  entryFile: string;
  installCommand?: string;
  testCommand: string;
  timeLimitMs: number;
  qualityWeight: number;
  speedWeight: number;
  efficiencyWeight: number;
}

export interface ModelOption {
  id: string;
  label: string;
  category: string;
  description: string;
}

export interface WorkspaceFile {
  path: string;
  content: string;
}

export type AgentPermissionMode = "ask" | "allow";

export interface AgentEditAction {
  filePath: string;
  content: string;
  explanation?: string;
}

export interface AgentCommandAction {
  command: string;
  reason?: string;
}

export interface AgentActionEnvelope {
  summary?: string;
  edits: AgentEditAction[];
  commands: AgentCommandAction[];
}

export interface SubmissionInfo {
  id: string;
  userId: string;
  challengeId: string;
  sessionId?: string | null;
  status: "attempted" | "passed";
  language: string;
  model?: string | null;
  code: string;
  durationMs: number;
  approxTokensUsed: number;
  testsPassed: number;
  testsTotal: number;
  qualityScore: number;
  speedScore: number;
  efficiencyScore: number;
  overallScore: number;
  output: string;
  createdAt: string;
  challenge?: ChallengeInfo;
}

export interface ProfileSummary {
  user: UserInfo;
  solvedCount: number;
  attemptedCount: number;
  acceptanceRate: number;
  averageScore: number;
  averageQualityScore: number;
  averageSpeedScore: number;
  averageEfficiencyScore: number;
  approxTokensUsed: number;
  rank: number;
  recentSubmissions: SubmissionInfo[];
  strengths: Array<{ category: string; averageScore: number; solves: number }>;
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  displayName?: string | null;
  solvedCount: number;
  averageScore: number;
  averageQualityScore: number;
  approxTokensUsed: number;
  rank: number;
}

export interface ChallengeSuggestionInfo {
  id: string;
  userId: string;
  challengeId?: string | null;
  title: string;
  description: string;
  sampleInput?: string | null;
  sampleOutput?: string | null;
  interviewContext?: string | null;
  notes?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewerId?: string | null;
  reviewerNotes?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  author?: UserInfo;
}

export interface SessionReplay {
  session: SessionInfo;
  prompts: PromptLogInfo[];
  snapshots: CodeSnapshotInfo[];
  commands: CommandLogInfo[];
  timeline: TimelineEvent[];
}

export interface TimelineEvent {
  type: "prompt" | "code_change" | "command";
  timestamp: string;
  data: PromptLogInfo | CodeSnapshotInfo | CommandLogInfo;
}

export interface ExecuteRequest {
  command: string;
  workspaceFiles?: WorkspaceFile[];
}

export interface ExecuteResponse {
  output: string;
  exitCode: number;
}

export interface PromptRequest {
  prompt: string;
  context?: string;
  model?: string;
  workspaceFiles?: WorkspaceFile[];
}

export interface StartSessionRequest {
  challengeId: string;
  selectedModel?: string;
}

export interface EvaluateSubmissionRequest {
  code: string;
  filename?: string;
}

export interface EvaluateSubmissionResponse {
  submission: SubmissionInfo;
  testsPassed: number;
  testsTotal: number;
  durationMs: number;
  qualityScore: number;
  speedScore: number;
  efficiencyScore: number;
  overallScore: number;
  output: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
