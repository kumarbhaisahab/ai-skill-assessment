import { prisma } from "@ai-assess/db";
import type { BenchmarkConfig, WorkspaceFile } from "@ai-assess/types";
import fs from "fs/promises";
import path from "path";
import { dockerService } from "./docker";
import { DEFAULT_MODEL, isAllowedModel } from "./models";

const CHALLENGE_DIR_MAP: Record<string, string> = {
  "Fix Broken Backend": "fix-broken-backend",
  "Add Feature to App": "add-feature",
  "Data Processing Task": "data-processing",
};
const CHALLENGES_ROOT = path.resolve(__dirname, "../../../../challenges");

function estimateTokens(text: string) {
  return Math.max(1, Math.ceil(text.length / 4));
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Number(value.toFixed(2))));
}

function parseBenchmarkSummary(output: string) {
  const lines = output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    const jsonStart = line.indexOf("{");
    const candidate = jsonStart >= 0 ? line.slice(jsonStart) : line;
    try {
      const parsed = JSON.parse(candidate);
      if (
        typeof parsed.passed === "number" &&
        typeof parsed.total === "number"
      ) {
        return {
          passed: parsed.passed,
          total: parsed.total,
        };
      }
    } catch {}
  }

  return { passed: 0, total: 0 };
}

function computeScores(params: {
  passed: number;
  total: number;
  durationMs: number;
  timeLimitMs: number;
  approxTokensUsed: number;
  benchmarkConfig: BenchmarkConfig;
}) {
  const correctnessRatio =
    params.total > 0 ? params.passed / params.total : 0;
  const qualityScore = clampScore(correctnessRatio * 100);
  const speedScore = clampScore(
    100 - (params.durationMs / Math.max(params.timeLimitMs, 1)) * 100
  );
  const efficiencyScore = clampScore(100 - params.approxTokensUsed / 50);
  const overallScore = clampScore(
    qualityScore * params.benchmarkConfig.qualityWeight +
      speedScore * params.benchmarkConfig.speedWeight +
      efficiencyScore * params.benchmarkConfig.efficiencyWeight
  );

  return {
    qualityScore,
    speedScore,
    efficiencyScore,
    overallScore,
  };
}

async function getChallengeRuntime(challengeId: string) {
  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
  });
  if (!challenge) throw new Error("Challenge not found");

  const benchmarkConfig = challenge.benchmarkConfig as BenchmarkConfig | null;
  if (!benchmarkConfig) {
    throw new Error("Challenge benchmark is not configured");
  }

  return {
    challenge,
    benchmarkConfig,
    challengeDir: CHALLENGE_DIR_MAP[challenge.title] || "fix-broken-backend",
  };
}

function mergeSnapshotFiles(
  baseFiles: WorkspaceFile[],
  snapshotFiles: WorkspaceFile[],
  preferredEntryFile?: string
) {
  const files = new Map<string, WorkspaceFile>();

  for (const file of baseFiles) {
    files.set(file.path, file);
  }

  for (const snapshot of snapshotFiles) {
    if (!snapshot.path || snapshot.path === "main") continue;
    files.set(snapshot.path, snapshot);
  }

  return [...files.values()].sort((left, right) => {
    if (preferredEntryFile) {
      if (left.path === preferredEntryFile) return -1;
      if (right.path === preferredEntryFile) return 1;
    }
    return left.path.localeCompare(right.path);
  });
}

async function readHostWorkspaceFiles(challengeDir: string) {
  const root = path.join(CHALLENGES_ROOT, challengeDir);
  const ignored = new Set(["node_modules", ".git", ".next"]);
  const files: WorkspaceFile[] = [];

  async function walk(directory: string) {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (ignored.has(entry.name)) continue;
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await walk(absolutePath);
        continue;
      }
      if (!entry.isFile()) continue;
      files.push({
        path: path.relative(root, absolutePath).replace(/\\/g, "/"),
        content: await fs.readFile(absolutePath, "utf8"),
      });
    }
  }

  await walk(root);
  return files;
}

export class SessionService {
  async startSession(
    userId: string,
    challengeId: string,
    selectedModel?: string
  ): Promise<any> {
    const model = isAllowedModel(selectedModel) ? selectedModel : DEFAULT_MODEL;
    const session = await prisma.session.create({
      data: { userId, challengeId, selectedModel: model },
      include: { challenge: true },
    });

    try {
      const { challengeDir } = await getChallengeRuntime(challengeId);
      const containerId = await dockerService.startContainer(session.id, challengeDir);
      await prisma.session.update({
        where: { id: session.id },
        data: { containerId },
      });
      return { ...session, containerId };
    } catch (error) {
      console.error("Docker container start failed:", error);
      return session;
    }
  }

  async updateSessionModel(sessionId: string, selectedModel: string) {
    if (!isAllowedModel(selectedModel)) {
      throw new Error("Unsupported model");
    }

    return prisma.session.update({
      where: { id: sessionId },
      data: { selectedModel },
    });
  }

  async syncWorkspaceFiles(sessionId: string, workspaceFiles: WorkspaceFile[]) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new Error("Session not found");

    if (!session.containerId) {
      throw new Error("Container not available");
    }

    for (const file of workspaceFiles) {
      await dockerService.writeFileToContainer(
        session.containerId,
        `/workspace/${file.path}`,
        file.content
      );
    }
  }

  async getWorkspaceFiles(sessionId: string) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        challenge: true,
        snapshots: {
          orderBy: { timestamp: "desc" },
        },
      },
    });
    if (!session) throw new Error("Session not found");

    const snapshotFiles: WorkspaceFile[] = [];
    for (const snapshot of session.snapshots) {
      if (!snapshotFiles.find((file) => file.path === snapshot.filename)) {
        snapshotFiles.push({
          path: snapshot.filename,
          content: snapshot.code,
        });
      }
    }

    const { benchmarkConfig, challengeDir } = await getChallengeRuntime(session.challengeId);

    if (session.containerId) {
      try {
        const files = await dockerService.readWorkspaceFiles(session.containerId);
        if (files.length > 0) {
          return mergeSnapshotFiles(files, snapshotFiles, benchmarkConfig.entryFile);
        }
      } catch (error) {
        console.error("Failed to read workspace files from container:", error);
      }
    }
    const hostFiles = await readHostWorkspaceFiles(challengeDir);
    if (hostFiles.length > 0) {
      return mergeSnapshotFiles(hostFiles, snapshotFiles, benchmarkConfig.entryFile);
    }

    if (snapshotFiles.length > 0) {
      return mergeSnapshotFiles([], snapshotFiles, benchmarkConfig.entryFile);
    }

    return [
      {
        path: benchmarkConfig.entryFile,
        content: session.challenge.starterCode,
      },
    ];
  }

  async executeCommand(
    sessionId: string,
    command: string,
    workspaceFiles?: WorkspaceFile[]
  ) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new Error("Session not found");

    if (workspaceFiles?.length && session.containerId) {
      await this.syncWorkspaceFiles(sessionId, workspaceFiles);
    }

    let output = "";
    let exitCode = 1;

    if (session.containerId) {
      const result = await dockerService.execInContainer(session.containerId, [
        "bash",
        "-c",
        command,
      ]);
      output = result.output;
      exitCode = result.exitCode;
    } else {
      output = "Container not available. Docker may not be running.";
      exitCode = 1;
    }

    await prisma.commandLog.create({
      data: { sessionId, command, output, exitCode },
    });

    return { output, exitCode };
  }

  async saveCodeSnapshot(sessionId: string, code: string, filename: string) {
    return prisma.codeSnapshot.create({
      data: { sessionId, code, filename },
    });
  }

  async evaluateSubmission(
    sessionId: string,
    code: string,
    filename?: string
  ): Promise<any> {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { challenge: true },
    });
    if (!session) throw new Error("Session not found");

    const { benchmarkConfig, challengeDir } = await getChallengeRuntime(
      session.challengeId
    );
    const entryFile = filename || benchmarkConfig.entryFile;
    const approxTokensUsed = session.approxPromptTokens + session.approxResponseTokens;
    const evaluation = await dockerService.runEphemeralEvaluation({
      challengeDir,
      entryFile,
      code,
      installCommand: benchmarkConfig.installCommand,
      testCommand: benchmarkConfig.testCommand,
      sessionId,
    });

    const benchmarkSummary = parseBenchmarkSummary(evaluation.output);
    const scores = computeScores({
      passed: benchmarkSummary.passed,
      total: benchmarkSummary.total,
      durationMs: evaluation.durationMs,
      timeLimitMs: benchmarkConfig.timeLimitMs,
      approxTokensUsed,
      benchmarkConfig,
    });

    const submission = await prisma.submission.create({
      data: {
        userId: session.userId,
        challengeId: session.challengeId,
        sessionId: session.id,
        status:
          benchmarkSummary.total > 0 &&
          benchmarkSummary.passed === benchmarkSummary.total
            ? "passed"
            : "attempted",
        language: session.challenge.language,
        model: session.selectedModel,
        code,
        durationMs: evaluation.durationMs,
        approxTokensUsed,
        testsPassed: benchmarkSummary.passed,
        testsTotal: benchmarkSummary.total,
        output: evaluation.output,
        ...scores,
      },
      include: { challenge: true },
    });

    await prisma.session.update({
      where: { id: session.id },
      data: {
        benchmarkScore: scores.overallScore,
        qualityScore: scores.qualityScore,
        speedScore: scores.speedScore,
        efficiencyScore: scores.efficiencyScore,
        overallScore: scores.overallScore,
      },
    });

    return {
      submission,
      testsPassed: benchmarkSummary.passed,
      testsTotal: benchmarkSummary.total,
      durationMs: evaluation.durationMs,
      output: evaluation.output,
      ...scores,
    };
  }

  async recordPromptUsage(
    sessionId: string,
    prompt: string,
    response: string,
    model?: string
  ) {
    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) throw new Error("Session not found");

    const approxPromptTokens = estimateTokens(prompt);
    const approxResponseTokens = estimateTokens(response);
    const effectiveModel = isAllowedModel(model) ? model : session.selectedModel;

    await prisma.promptLog.create({
      data: {
        sessionId,
        prompt,
        response,
        model: effectiveModel,
        approxPromptTokens,
        approxResponseTokens,
      },
    });

    await prisma.session.update({
      where: { id: sessionId },
      data: {
        approxPromptTokens: {
          increment: approxPromptTokens,
        },
        approxResponseTokens: {
          increment: approxResponseTokens,
        },
      },
    });
  }

  async endSession(sessionId: string) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new Error("Session not found");

    if (session.containerId) {
      await dockerService.stopContainer(session.containerId);
    }

    return prisma.session.update({
      where: { id: sessionId },
      data: { endTime: new Date() },
    });
  }

  async getSession(sessionId: string): Promise<any> {
    return prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        challenge: true,
        user: true,
        prompts: { orderBy: { timestamp: "asc" } },
        snapshots: { orderBy: { timestamp: "asc" } },
        commands: { orderBy: { timestamp: "asc" } },
        submissions: { orderBy: { createdAt: "desc" } },
      },
    });
  }

  async getSessionsByUser(userId: string): Promise<any[]> {
    return prisma.session.findMany({
      where: { userId },
      include: { challenge: true },
      orderBy: { startTime: "desc" },
    });
  }

  async getAllSessions(): Promise<any[]> {
    return prisma.session.findMany({
      include: { challenge: true, user: true },
      orderBy: { startTime: "desc" },
    });
  }
}

export const sessionService = new SessionService();
