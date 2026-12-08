// Tiny static server for the demo. Uses HTTPS if certs/cert.pem and certs/key.pem exist.
import http from "node:http";
import https from "node:https";
import fs from "node:fs";

const FILES = {
  "/": ["index.html", "text/html"],
  "/index.html": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};

function handle(req, res) {
  const file = FILES[new URL(req.url, "http://x").pathname];
  if (!file) return res.writeHead(404).end("Not found");
  res.writeHead(200, { "Content-Type": file[1], "Cache-Control": "no-store" });
  res.end(fs.readFileSync(new URL(file[0], import.meta.url)));
}

const tls = fs.existsSync("certs/cert.pem") && fs.existsSync("certs/key.pem");
const port = process.env.PORT || (tls ? 8443 : 8080);
const server = tls
  ? https.createServer({ cert: fs.readFileSync("certs/cert.pem"), key: fs.readFileSync("certs/key.pem") }, handle)
  : http.createServer(handle);

server.listen(port, "127.0.0.1", () => {
  console.log(`Demo Bank on ${tls ? "https" : "http"}://127.0.0.1:${port}`);
});
