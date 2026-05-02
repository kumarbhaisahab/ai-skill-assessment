const { spawn } = require("child_process");
const http = require("http");

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 3000,
        path,
        method,
        headers: body
          ? {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(body),
            }
          : {},
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode || 0,
            body: data,
          });
        });
      }
    );

    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const res = await request("GET", "/api/users");
      if (res.status) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  throw new Error("Server did not start in time");
}

async function main() {
  const server = spawn("node", ["app.js"], {
    stdio: "ignore",
  });

  try {
    await waitForServer();

    const checks = [];
    const searchRes = await request("GET", "/api/users/search?q=alice");
    const search = JSON.parse(searchRes.body);
    checks.push(searchRes.status === 200 && Array.isArray(search) && search.length >= 1);

    const patchRes = await request(
      "PATCH",
      "/api/users/1",
      JSON.stringify({ email: "alice+updated@example.com" })
    );
    const patched = JSON.parse(patchRes.body);
    checks.push(patchRes.status === 200 && patched.email === "alice+updated@example.com");

    const invalidCreateRes = await request(
      "POST",
      "/api/users",
      JSON.stringify({ name: "", email: "bad-email" })
    );
    checks.push(invalidCreateRes.status >= 400);

    const passed = checks.filter(Boolean).length;
    console.log(
      JSON.stringify({
        passed,
        total: checks.length,
        success: passed === checks.length,
      })
    );
    process.exit(passed === checks.length ? 0 : 1);
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ passed: 0, total: 3, success: false, error: error.message }));
  process.exit(1);
});
