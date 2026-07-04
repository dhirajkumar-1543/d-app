const http = require("http");
const fs = require("fs");
const path = require("path");

const preferredPort = Number(process.env.PORT || 5173);
const root = path.join(__dirname, "..", "client");

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const app = http.createServer((request, response) => {
  const host = request.headers.host || `localhost:${preferredPort}`;
  const url = new URL(request.url, `http://${host}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path
    .normalize(decodeURIComponent(requestedPath))
    .replace(/^[/\\]+/, "")
    .replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(root, safePath);

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": types[path.extname(filePath)] || "application/octet-stream",
    });
    response.end(content);
  });
});

app.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${preferredPort} is busy. Stop the old server or run with another PORT.`
    );
    return;
  }

  throw error;
});

app.listen(preferredPort, () => {
  console.log(`Stellar dApp running at http://localhost:${preferredPort}`);
});
