import { chromium } from "playwright";
export async function launch() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--disable-dev-shm-usage"],
  });
}
export async function visit(page, url) {
  return page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
}
