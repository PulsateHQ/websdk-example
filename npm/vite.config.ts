import fs from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// HTTPS when ../certs/cert.pem and ../certs/key.pem exist, like the script-tag
// example. Same ports too, so one registered domain serves both examples.
const cert = new URL("../certs/cert.pem", import.meta.url);
const key = new URL("../certs/key.pem", import.meta.url);
const tls = fs.existsSync(cert) && fs.existsSync(key);

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: Number(process.env.PORT) || (tls ? 8443 : 8080),
    strictPort: true,
    https: tls ? { cert: fs.readFileSync(cert), key: fs.readFileSync(key) } : undefined,
    // Local host names such as websdk-demo.test. Add yours if it ends differently.
    allowedHosts: [".test"],
  },
});
