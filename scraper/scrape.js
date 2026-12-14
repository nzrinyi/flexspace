import { centralSchedule } from "./parsers/starr.js";
import { launch } from "./browser.js";
import {
  recreation,
  quickImport,
  fetchOttRec,
} from "./parsers/ottawaRecParser.js";
import { library } from "./parsers/oplLibraryParser.js";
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
let browser, exportPromise;
let libraryResults,
  successes = 0;
try {
  for (const f of facilities) {
    const status = db?.collection("sync_status").doc(f.facilityId);
    const lastAttempt = new Date().toISOString();
    let page, sourceError;
    let warning = null,
      events;
    const importing =
      process.env.IMPORT_ID === f.facilityId &&
      process.env.IMPORT_TEXT &&
      f.category === "swim";
    try {
      if (f.category !== "swim") {
        browser ??= await launch();
        page = await browser.newPage();
      }
      if (f.category === "library") {
        libraryResults ??= library(page, today);
        events = (await libraryResults).get(f.facilityId);
      } else if (f.category === "swim") {
        try {
          exportPromise ??= fetchOttRec();
          events = recreation(await exportPromise, f, today);
          if (!events.size)
            throw Error(
              "OttRec returned no matching sessions. Saved schedule retained.",
            );
        } catch (e) {
          sourceError = e.message.startsWith("OttRec")
            ? e.message
            : "OttRec export unavailable. Saved schedule retained.";
          if (!importing) throw Error(sourceError);
          warning = sourceError;
        }
        if (importing) {
          const manual = quickImport(process.env.IMPORT_TEXT, f, today);
          if (manual.size) {
            events ??= new Map();
            for (const [id, e] of manual)
              events.set(id, { ...e, imported: true });
            warning = [
              warning,
              "Quick Import saved " + manual.size + " sessions",
            ]
              .filter(Boolean)
              .join(". ");
          } else warning = "Quick Import found no valid sessions";
        }
      } else {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await page.goto(f.sourceUrl, {
              waitUntil: "domcontentloaded",
              timeout: 45000,
            });
            if (!response?.ok()) throw Error("HTTP " + response?.status());
            break;
          } catch (error) {
            if (attempt || error.message.startsWith("HTTP 4")) throw error;
            await page.waitForTimeout(3000);
          }
        }
        await page.waitForTimeout(2500);
        let html = await page.content();
        if (f.category === "gymnastics") {
          const options = page
            .locator('select option[value="1"]')
            .filter({ hasText: /Central - 2766 Lancaster Rd/i });
          for (const option of await options.all()) {
            await option.evaluate((el) => {
              el.selected = true;
              el.closest("select").dispatchEvent(
                new Event("change", { bubbles: true }),
              );
            });
          }
          await page.waitForTimeout(2500);
          const selected = await options.evaluateAll(
            (list) => list.length && list.every((x) => x.selected),
          );
          if (selected)
            html = centralSchedule(await page.locator("body").innerText());
        }
        events = parse(html, { ...f, sourceUrl: page.url() }, today);
      }
      if (!events?.size)
        throw Error(
          warning || "No valid sessions found. Saved schedule retained.",
        );
      console.log(f.facilityName, events.size);
      console.log("::notice::" + f.facilityId + " parsed " + events.size);
      if (dry) {
        successes++;
        console.log([...events.values()]);
        continue;
      }
      const collection = db.collection("events"),
        batch = db.batch();
      const old = await collection
        .where("facilityId", "==", f.facilityId)
        .get();
      for (const doc of old.docs)
        if (
          !importing &&
          !doc.data().imported &&
          f.category !== "library" &&
          doc.data().date >= today.toISODate() &&
          !events.has(doc.id) &&
          [...events.values()].some((e) => e.category === doc.data().category)
        )
          batch.delete(doc.ref);
      const now = new Date().toISOString();
      const overrides = new Map(
        old.docs
          .filter((doc) => doc.data().imported)
          .map((doc) => [doc.id, doc.data()]),
      );
      for (const [id, e] of events) {
        const value = e.imported ? e : (overrides.get(id) ?? e);
        batch.set(collection.doc(id), { ...value, lastScrapedAt: now });
      }
      batch.set(status, {
        lastAttempt,
        lastSuccess: now,
        eventCount: events.size,
        status: sourceError
          ? "error"
          : warning ||
              (f.category !== "swim" &&
                [...events.values()].some((e) => e.holidayWarning))
            ? "warning"
            : "ok",
        errorMessage: warning,
      });
      await batch.commit();
      successes++;
      console.log(
        "::notice::Saved " + events.size + " sessions for " + f.facilityId,
      );
    } catch (e) {
      console.error(f.facilityId, e.message);
      const emptyLibrary = f.category === "library" && events?.size === 0;
      const reason = emptyLibrary
        ? "No matching programs in the library listings checked. Saved sessions retained."
        : (e.message.match(/net::ERR_[A-Z_]+/)?.[0] ??
          (e.code === 7
            ? "Firestore permission denied"
            : e.message.startsWith("OttRec") ||
                e.message.startsWith("HTTP ") ||
                e.message.startsWith("No valid")
              ? e.message
              : "Failed at " + (e.code || e.name)));
      console.log("::warning::" + f.facilityId + " " + reason);
      if (e.code === 7) process.exitCode = 1;
      if (status) {
        const previous = (await status.get()).data();
        await status.set({
          lastAttempt,
          lastSuccess: previous?.lastSuccess ?? null,
          eventCount: 0,
          status: emptyLibrary ? "warning" : "error",
          errorMessage: reason,
        });
      }
    } finally {
      await page?.close();
    }
  }
} finally {
  await browser?.close();
}

if (!successes) process.exitCode = 1;
