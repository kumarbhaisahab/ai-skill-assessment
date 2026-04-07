import { prisma } from "@ai-assess/db";
import { dockerService } from "./docker";

const CHALLENGE_DIR_MAP: Record<string, string> = {};

async function getChallengeDir(challengeId: string): Promise<string> {
  if (CHALLENGE_DIR_MAP[challengeId]) return CHALLENGE_DIR_MAP[challengeId];

  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
  });
  if (!challenge) throw new Error("Challenge not found");

  const dirMap: Record<string, string> = {
    "Fix Broken Backend": "fix-broken-backend",
    "Add Feature to App": "add-feature",
    "Data Processing Task": "data-processing",
  };

  const dir = dirMap[challenge.title] || "fix-broken-backend";
  CHALLENGE_DIR_MAP[challengeId] = dir;
  return dir;
}

export class SessionService {
  async startSession(userId: string, challengeId: string) {
    const session = await prisma.session.create({
      data: { userId, challengeId },
      include: { challenge: true },
    });

    try {
      const challengeDir = await getChallengeDir(challengeId);
      const containerId = await dockerService.startContainer(
        session.id,
        challengeDir
      );
      await prisma.session.update({
        where: { id: session.id },
        data: { containerId },
      });
      return { ...session, containerId };
    } catch (error) {
      console.error("Docker container start failed:", error);
      // Return session without container (container features will be degraded)
      return session;
    }
  }

  async executeCommand(sessionId: string, command: string) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new Error("Session not found");

    let output = "";
    let exitCode = 1;

    if (session.containerId) {
      const result = await dockerService.execInContainer(
        session.containerId,
        ["bash", "-c", command]
      );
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

  async getSession(sessionId: string) {
    return prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        challenge: true,
        user: true,
        prompts: { orderBy: { timestamp: "asc" } },
        snapshots: { orderBy: { timestamp: "asc" } },
        commands: { orderBy: { timestamp: "asc" } },
      },
    });
  }

  async getSessionsByUser(userId: string) {
    return prisma.session.findMany({
      where: { userId },
      include: { challenge: true },
      orderBy: { startTime: "desc" },
    });
  }

  async getAllSessions() {
    return prisma.session.findMany({
      include: { challenge: true, user: true },
      orderBy: { startTime: "desc" },
    });
  }
}

export const sessionService = new SessionService();
