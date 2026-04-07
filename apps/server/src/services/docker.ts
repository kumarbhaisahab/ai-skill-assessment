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
