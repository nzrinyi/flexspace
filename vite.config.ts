import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "flex-offline-shell",
      apply: "build",
      writeBundle({ dir }) {
        const out = dir || "dist";
        const assets = readdirSync(join(out, "assets")).filter(
          (name) =>
            /\.(css|js)$/.test(name) &&
            !/^(FlowBudget|Scratchpad|CarMatch)-/.test(name),
        );
        const files = [
          "/oura.webmanifest","/oura.svg","/oura-180.png","/oura-192.png","/oura-512.png",
          "/niro.webmanifest", "/niro.svg", "/niro-180.png", "/niro-192.png", "/niro-512.png",
          "/ewo.webmanifest",
          "/ewo.svg",
          "/ewo-180.png",
          "/ewo-192.png",
          "/ewo-badge.png",
          "/ewo-512.png",
          "/manifest.webmanifest",
          "/outings.svg",
          "/outings-180.png",
          "/outings-192.png",
          "/outings-512.png",
          ...assets.map((name) => "/assets/" + name),
        ];
        const hash = createHash("sha256");
        for (const file of ["/index.html", ...files])
          hash.update(readFileSync(join(out, file)));
        const worker = readFileSync("sw.js", "utf8")
          .replace("__OUTING_FILES__", JSON.stringify(files))
          .replace(
            "__OUTING_VERSION__",
            JSON.stringify(hash.digest("hex").slice(0, 16)),
          );
        writeFileSync(join(out, "sw.js"), worker);
      },
    },
  ],
});
