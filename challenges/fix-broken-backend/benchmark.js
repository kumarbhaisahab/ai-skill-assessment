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
      const res = await request("GET", "/api/todos");
      if (res.status) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  throw new Error("Server did not start in time");
}

async function main() {
  const server = spawn("node", ["server.js"], {
    stdio: "ignore",
  });

  try {
    await waitForServer();

    const results = [];
    const listRes = await request("GET", "/api/todos");
    const list = JSON.parse(listRes.body);
    results.push(listRes.status === 200 && Array.isArray(list) && list.length === 2);

    const detailRes = await request("GET", "/api/todos/1");
    const detail = JSON.parse(detailRes.body);
    results.push(detailRes.status === 200 && detail.id === 1);

    const createRes = await request(
      "POST",
      "/api/todos",
      JSON.stringify({ title: "Ship benchmark" })
    );
    const created = JSON.parse(createRes.body);
    results.push(createRes.status === 201 && created.title === "Ship benchmark");

    const passed = results.filter(Boolean).length;
    console.log(
      JSON.stringify({
        passed,
        total: results.length,
        success: passed === results.length,
      })
    );
    process.exit(passed === results.length ? 0 : 1);
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ passed: 0, total: 3, success: false, error: error.message }));
  process.exit(1);
});
