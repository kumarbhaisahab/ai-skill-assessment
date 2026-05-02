import Dockerode from "dockerode";
import path from "path";

const docker = new Dockerode({ socketPath: "/var/run/docker.sock" });

const SANDBOX_IMAGE = "ai-assess-sandbox";
const CHALLENGES_DIR = path.resolve(__dirname, "../../../../challenges");

export class DockerService {
  async ensureImage(): Promise<void> {
    try {
      await docker.getImage(SANDBOX_IMAGE).inspect();
    } catch {
      console.log("Building sandbox image...");
      const buildContext = path.resolve(__dirname, "../../../../docker");
      const stream = await docker.buildImage(
        { context: buildContext, src: ["Dockerfile"] },
        { t: SANDBOX_IMAGE }
      );
      await new Promise<void>((resolve, reject) => {
        docker.modem.followProgress(stream, (err: Error | null) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
  }

  async startContainer(
    sessionId: string,
    challengeDir: string
  ): Promise<string> {
    await this.ensureImage();

    const hostPath = path.join(CHALLENGES_DIR, challengeDir);

    const container = await docker.createContainer({
      Image: SANDBOX_IMAGE,
      name: `session-${sessionId}`,
      Tty: true,
      Cmd: ["/bin/bash"],
      OpenStdin: true,
      WorkingDir: "/workspace",
      HostConfig: {
        Binds: [`${hostPath}:/workspace/challenge:ro`],
        Memory: 512 * 1024 * 1024, // 512MB
        CpuPeriod: 100000,
        CpuQuota: 50000, // 50% of one CPU
      },
    });

    await container.start();

    // Copy challenge files to writable workspace
    await this.execInContainer(container.id, [
      "bash",
      "-c",
      "cp -r /workspace/challenge/* /workspace/ 2>/dev/null || true",
    ]);

    return container.id;
  }

  async createIsolatedWorkspaceContainer(
    challengeDir: string,
    name: string
  ): Promise<string> {
    await this.ensureImage();

    const hostPath = path.join(CHALLENGES_DIR, challengeDir);

    const container = await docker.createContainer({
      Image: SANDBOX_IMAGE,
      name,
      Tty: true,
      Cmd: ["/bin/bash"],
      OpenStdin: true,
      WorkingDir: "/workspace",
      HostConfig: {
        AutoRemove: false,
        Binds: [`${hostPath}:/workspace/challenge:ro`],
        Memory: 512 * 1024 * 1024,
        CpuPeriod: 100000,
        CpuQuota: 50000,
      },
    });

    await container.start();
    await this.execInContainer(container.id, [
      "bash",
      "-c",
      "cp -r /workspace/challenge/* /workspace/ 2>/dev/null || true",
    ]);

    return container.id;
  }

  async execInContainer(
    containerId: string,
    cmd: string[]
  ): Promise<{ output: string; exitCode: number }> {
    const container = docker.getContainer(containerId);

    const exec = await container.exec({
      Cmd: cmd,
      AttachStdout: true,
      AttachStderr: true,
    });

    const stream = await exec.start({ Detach: false, Tty: false });

    return new Promise((resolve) => {
      let output = "";
      stream.on("data", (chunk: Buffer) => {
        output += chunk.toString("utf8");
      });
      stream.on("end", async () => {
        const inspect = await exec.inspect();
        resolve({
          output: output.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""),
          exitCode: inspect.ExitCode ?? 0,
        });
      });
    });
  }

  async writeFileToContainer(
    containerId: string,
    filePath: string,
    contents: string
  ): Promise<void> {
    const encoded = Buffer.from(contents, "utf8").toString("base64");
    const script =
      "const fs=require('fs');const path=require('path');const target=process.argv[1];fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,Buffer.from(process.argv[2],'base64').toString('utf8'));";

    const result = await this.execInContainer(containerId, [
      "node",
      "-e",
      script,
      filePath,
      encoded,
    ]);

    if (result.exitCode !== 0) {
      throw new Error(`Failed to write ${filePath}: ${result.output}`);
    }
  }

  async readWorkspaceFiles(
    containerId: string
  ): Promise<Array<{ path: string; content: string }>> {
    const script = `
      const fs = require("fs");
      const path = require("path");
      const root = "/workspace";
      const ignored = new Set(["node_modules", ".git", ".next", "challenge"]);
      const files = [];

      function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (ignored.has(entry.name)) continue;
          const absolutePath = path.join(dir, entry.name);
          const relativePath = path.relative(root, absolutePath);
          if (entry.isDirectory()) {
            walk(absolutePath);
            continue;
          }
          if (!entry.isFile()) continue;
          const content = fs.readFileSync(absolutePath, "utf8");
          files.push({ path: relativePath, content });
        }
      }

      walk(root);
      process.stdout.write(JSON.stringify(files));
    `;

    const result = await this.execInContainer(containerId, ["node", "-e", script]);
    if (result.exitCode !== 0) {
      throw new Error(`Failed to read workspace files: ${result.output}`);
    }

    const output = result.output.trim();
    const jsonStart = output.indexOf("[");
    const candidate = jsonStart >= 0 ? output.slice(jsonStart) : output;

    try {
      return JSON.parse(candidate || "[]");
    } catch (error) {
      throw new Error(`Invalid workspace file response: ${String(error)}`);
    }
  }

  async runEphemeralEvaluation(params: {
    challengeDir: string;
    entryFile: string;
    code: string;
    installCommand?: string;
    testCommand: string;
    sessionId: string;
  }): Promise<{ output: string; exitCode: number; durationMs: number }> {
    const name = `eval-${params.sessionId}-${Date.now()}`;
    const containerId = await this.createIsolatedWorkspaceContainer(
      params.challengeDir,
      name
    );

    const startedAt = Date.now();

    try {
      await this.writeFileToContainer(containerId, `/workspace/${params.entryFile}`, params.code);

      if (params.installCommand) {
        const install = await this.execInContainer(containerId, [
          "bash",
          "-lc",
          params.installCommand,
        ]);
        if (install.exitCode !== 0) {
          return {
            output: install.output,
            exitCode: install.exitCode,
            durationMs: Date.now() - startedAt,
          };
        }
      }

      const result = await this.execInContainer(containerId, [
        "bash",
        "-lc",
        params.testCommand,
      ]);

      return {
        ...result,
        durationMs: Date.now() - startedAt,
      };
    } finally {
      await this.stopContainer(containerId);
    }
  }

  async stopContainer(containerId: string): Promise<void> {
    try {
      const container = docker.getContainer(containerId);
      await container.stop({ t: 5 });
      await container.remove();
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes("not found") && !msg.includes("already")) {
        console.error("Error stopping container:", error);
      }
    }
  }
}

export const dockerService = new DockerService();
