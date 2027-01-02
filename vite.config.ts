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
      writeBundle({ dir }, bundle) {
        const out = dir || "dist";
        const assets = readdirSync(join(out, "assets")).filter(
          (name) =>
            /\.(css|js)$/.test(name) &&
            !/^(FlowBudget|Scratchpad|CarMatch)-/.test(name),
        );
        const files = [
          "/oura.webmanifest",
          "/oura.svg",
          "/oura-180.png",
          "/oura-192.png",
          "/oura-512.png",
          "/niro.webmanifest",
          "/niro.svg",
          "/niro-180.png",
          "/niro-192.png",
          "/niro-512.png",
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
        const groups: Record<string, string[]> = {};
        const entry = Object.values(bundle).find(
          (f) => f.type === "chunk" && f.isEntry,
        );
        if (!entry) throw Error("Missing app shell");
        for (const [app, chunk, icon, manifest] of [
          ["weather", "ForecastTracker", "ewo", "ewo.webmanifest"],
          ["outings", "Outings", "outings", "manifest.webmanifest"],
          ["niro", "Niro", "niro", "niro.webmanifest"],
          ["oura", "Oura", "oura", "oura.webmanifest"],
        ]) {
          const assets = new Set<string>();
          function include(name: string) {
            if (assets.has("/" + name)) return;
            assets.add("/" + name);
            const file = bundle[name];
            if (file?.type === "chunk") {
              for (const dep of file.imports) include(dep);
              for (const css of file.viteMetadata?.importedCss ?? [])
                assets.add("/" + css);
            }
          }
          const module = Object.values(bundle).find(
            (f) => f.type === "chunk" && f.name === chunk,
          );
          if (!module) throw Error("Missing app chunk " + chunk);
          include(entry.fileName);
          include(module.fileName);
          groups[app] = [
            ...assets,
            "/" + manifest,
            ...files.filter(
              (f) =>
                f.startsWith("/" + icon + "-") || f === "/" + icon + ".svg",
            ),
          ];
        }
        const hash = createHash("sha256");
        for (const file of ["/index.html", ...files])
          hash.update(readFileSync(join(out, file)));
        const worker = readFileSync("sw.js", "utf8")
          .replace("__APP_GROUPS__", JSON.stringify(groups))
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
