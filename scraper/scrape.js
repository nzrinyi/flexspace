import { chromium } from "playwright";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { DateTime } from "luxon";
import { facilities } from "../src/facilities.ts";
import { parse } from "./parsers/index.js";
const dry = process.argv.includes("--dry-run");
const db = dry
  ? null
  : getFirestore(
      initializeApp({
        credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
      }),
    );
const today = DateTime.now().setZone("America/Toronto").startOf("day");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  for (const f of facilities) {
    const status = db?.collection("sync_status").doc(f.facilityId);
    const lastAttempt = new Date().toISOString();
    const page = await browser.newPage();
    try {
      const response = await page.goto(f.sourceUrl, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      if (!response?.ok()) throw Error("HTTP " + response?.status());
      await page.waitForTimeout(2500);
      if (f.category === "gymnastics") {
        const central=page.getByText(/^Central\s*[-–]\s*2766 Lancaster Rd/i).first()
        if(await central.count()){
          const info=await central.evaluate(el=>({tag:el.outerHTML.slice(0,300),href:el.closest("a")?.getAttribute("href")}))
          if(!info.href || info.href.startsWith("#")){
            await central.evaluate(el=>{if(el.tagName==="OPTION"){el.selected=true;el.closest("select").dispatchEvent(new Event("change",{bubbles:true}))}else el.click()})
            await page.waitForTimeout(2500)
          }
          const lines=(await page.locator("body").innerText()).split("\n").map(x=>x.trim()).filter(Boolean)
          const i=lines.findIndex(x=>/2766 Lancaster/i.test(x))
          console.log("::notice::Central "+JSON.stringify(info)+" "+lines.slice(i,i+26).join(" | ").slice(0,900))
        }
      }
      const events = parse(
        await page.content(),
        { ...f, sourceUrl: page.url() },
        today,
      );
      if (!events.size)
        throw Error("No valid sessions found. Saved schedule retained.");
      console.log(f.facilityName, events.size);
      console.log("::notice::" + f.facilityId + " parsed " + events.size);
      if (dry) {
        console.log([...events.values()]);
        continue;
      }
      const collection = db.collection("events"),
        batch = db.batch();
      const old = await collection
        .where("facilityId", "==", f.facilityId)
        .get();
      for (const doc of old.docs)
        if (doc.data().date >= today.toISODate() && !events.has(doc.id))
          batch.delete(doc.ref);
      const now = new Date().toISOString();
      for (const [id, e] of events)
        batch.set(collection.doc(id), { ...e, lastScrapedAt: now });
      batch.set(status, {
        lastAttempt,
        lastSuccess: now,
        eventCount: events.size,
        status: [...events.values()].some((e) => e.holidayWarning)
          ? "warning"
          : "ok",
        errorMessage: null,
      });
      await batch.commit();
    } catch (e) {
      console.error(f.facilityId, e.message);
      const reason = e.code === 7 ? "Firestore permission denied" : e.message.startsWith("HTTP ") || e.message.startsWith("No valid") ? e.message : "Failed at " + (e.code || e.name);
      console.log("::error::" + f.facilityId + " " + reason);
      process.exitCode = 1;
      if (status) {
        const previous = (await status.get()).data();
        await status.set({
          lastAttempt,
          lastSuccess: previous?.lastSuccess ?? null,
          eventCount: 0,
          status: "error",
          errorMessage:
            "Schedule unavailable. Check the source and workflow logs.",
        });
      }
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
