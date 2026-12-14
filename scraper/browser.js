import { chromium } from "playwright";
export async function launch() {
  return chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--disable-dev-shm-usage"],
  });
}
export async function context(browser) {
  return browser.newContext({
    locale: "en-CA",
    timezoneId: "America/Toronto",
    extraHTTPHeaders: { "Accept-Language": "en-CA,en;q=0.9" },
  });
}
export async function visit(page, url) {
  return page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
}
