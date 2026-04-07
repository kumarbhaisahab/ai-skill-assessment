export interface UserInfo {
  id: string;
  firebaseUid: string;
  email: string;
  role: "candidate" | "recruiter";
}

export interface ChallengeInfo {
  id: string;
  title: string;
  description: string;
  starterCode: string;
  language: string;
}

export interface SessionInfo {
  id: string;
  userId: string;
  challengeId: string;
  containerId?: string;
  startTime: string;
  endTime?: string;
  challenge?: ChallengeInfo;
  user?: UserInfo;
}

export interface PromptLogInfo {
  id: string;
  sessionId: string;
  prompt: string;
  response: string;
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
  timestamp: string;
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
}

export interface ExecuteResponse {
  output: string;
  exitCode: number;
}

export interface PromptRequest {
  prompt: string;
  context?: string;
}

export interface StartSessionRequest {
  challengeId: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
