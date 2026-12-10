// Tiny static server for the demo. Uses HTTPS if ../certs/cert.pem and
// ../certs/key.pem exist. Creates config.local.js from the template on first start.
import http from "node:http";
import https from "node:https";
import fs from "node:fs";

const here = (name) => new URL(name, import.meta.url);

const FILES = {
  "/": ["index.html", "text/html"],
  "/index.html": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/config.local.js": ["config.local.js", "text/javascript"],
  "/demo-settings.js": ["demo-settings.js", "text/javascript"],
  "/demo-log.js": ["demo-log.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};

if (!fs.existsSync(here("config.local.js"))) {
  fs.copyFileSync(here("config.example.js"), here("config.local.js"));
  console.log("Created config.local.js. Paste your Web SDK key there, or on the page.");
}

function handle(req, res) {
  const file = FILES[new URL(req.url, "http://x").pathname];
  if (!file) return res.writeHead(404).end("Not found");
  res.writeHead(200, { "Content-Type": file[1], "Cache-Control": "no-store" });
  res.end(fs.readFileSync(here(file[0])));
}

const cert = here("../certs/cert.pem");
const key = here("../certs/key.pem");
const tls = fs.existsSync(cert) && fs.existsSync(key);
const port = process.env.PORT || (tls ? 8443 : 8080);
const server = tls
  ? https.createServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }, handle)
  : http.createServer(handle);

server.listen(port, "127.0.0.1", () => {
  console.log(`Demo Bank on ${tls ? "https" : "http"}://127.0.0.1:${port}`);
});
