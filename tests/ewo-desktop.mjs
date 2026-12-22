import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { preview } from "vite";
const server = await preview({
  preview: { strictPort: true, port: 4179, host: "127.0.0.1" },
});
const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--no-sandbox"],
});
try {
  const ctx = await browser.newContext({ permissions: ["notifications"] });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const session = await ctx.newCDPSession(page);
  let rid;
  session.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
    if (registrations.length) rid = registrations[0].registrationId;
  });
  await session.send("ServiceWorker.enable");
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("http://127.0.0.1:4179/?app=weather");
  await page.getByLabel("EWO settings").click();
  await page.getByText("Test notification", { exact: true }).click();
  await page.getByText(/Display test sent/).waitFor();
  console.log("display test passed");
  await session.send("ServiceWorker.deliverPushMessage", {
    origin: "http://127.0.0.1:4179",
    registrationId: rid,
    data: JSON.stringify({ body: "Feels like -5°C", date: "2026-12-21" }),
  });
  await page.waitForFunction(async () =>
    (await (await navigator.serviceWorker.ready).getNotifications()).some(
      (n) =>
        n.body === "Feels like -5°C" &&
        n.badge.endsWith("/ewo-badge.png") &&
        n.icon.endsWith("/ewo-192.png"),
    ),
  );
  console.log("desktop worker push received");
} finally {
  await browser.close();
  server.httpServer.close();
}
