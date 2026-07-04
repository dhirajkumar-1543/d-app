const { execSync, spawn } = require("child_process");
const path = require("path");

const serverPath = path.join(__dirname, "server.js");
const port = process.env.PORT || "5173";

try {
  const output = execSync(`netstat -ano | findstr :${port}`, { encoding: "utf8" });
  const pids = new Set(
    output
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/).pop())
      .filter(Boolean)
  );

  for (const pid of pids) {
    if (pid !== String(process.pid)) {
      execSync(`taskkill /PID ${pid} /F`, { stdio: "ignore" });
    }
  }
} catch {
  // Nothing was listening on the dev port.
}

const server = spawn(process.execPath, [serverPath], {
  stdio: "inherit",
});

server.on("exit", (code) => {
  process.exit(code || 0);
});
