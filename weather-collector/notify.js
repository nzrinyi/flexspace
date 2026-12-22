import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { setTimeout as wait } from "node:timers/promises";
import {
  currentWeather,
  message,
  timing,
  trustedEndpoint,
} from "./briefing.js";

const db = getFirestore(
  initializeApp({
    credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
  }),
);
const secret = db.doc("ewo_private/vapid");
const keys = await db.runTransaction(async (tx) => {
  const stored = await tx.get(secret);
  if (stored.exists) return stored.data();
  const pair = await generateVAPIDKeys();
  tx.create(secret, pair);
  tx.set(db.doc("ewo_config/push"), { publicKey: pair.publicKey });
  return pair;
});
const options = {
  vapidDetails: { ...keys, subject: "https://flexspace-1.web.app/weather/" },
  TTL: 3600,
  urgency: "high",
  topic: "ewo-daily",
  timeout: 15000,
};

async function deliver(doc, ledger, date, weather) {
  const { subscription, fields } = doc.data();
  if (!trustedEndpoint(subscription.endpoint)) {
    console.warn("Unrecognized push gateway");
    return;
  }
  // Claim once per installation and Ottawa date, even after a settings edit.
  const claimed = await db.runTransaction(async (tx) => {
    const [current, sent] = await tx.getAll(doc.ref, ledger);
    if (
      !current.updateTime?.isEqual(doc.updateTime) ||
      sent.get("date") === date
    )
      return false;
    tx.set(ledger, { date });
    return true;
  });
  if (!claimed) return;
  try {
    await sendNotification(
      subscription,
      JSON.stringify({ body: message(weather, fields), date }),
      options,
    );
    console.log("Push accepted by gateway");
  } catch (error) {
    const status = error.statusCode;
    if (status === 404 || status === 410)
      await doc.ref.delete({ lastUpdateTime: doc.updateTime }).catch(() => {});
    else {
      console.warn("Push delivery failed", Number(status) || "transport");
      if (!status || status === 429 || status >= 500) await ledger.delete();
    }
  }
}

async function run() {
  const until = Date.now() + 180 * 60000;
  while (Date.now() < until) {
    const docs = (await db.collection("ewo_devices").get()).docs;
    console.log("Daily subscriptions:", docs.length);
    if (!docs.length) return;
    const ledgers = await db.getAll(
      ...docs.map((d) => db.doc("ewo_delivery/" + d.id)),
    );
    const now = new Date();
    let next = Infinity,
      weather;
    for (const [i, doc] of docs.entries()) {
      const { date, delta } = timing(doc.data(), ledgers[i].get("date"), now);
      if (delta > 0) {
        next = Math.min(next, delta);
        continue;
      }
      weather ??= await currentWeather();
      await deliver(doc, ledgers[i].ref, date, weather);
    }
    if (next > 180) return;
    // Recheck changed settings and DST while waiting for a nearby delivery.
    await wait(
      Math.max(
        1000,
        Math.min(next, 10) * 60000 -
          now.getSeconds() * 1000 -
          now.getMilliseconds(),
      ),
    );
  }
}
if (process.argv.includes("--check")) {
  const data = await currentWeather();
  console.log(
    "::notice::Push keys ready and live Ottawa feed verified. " +
      message(data, ["feels", "chance", "amount", "snow"]),
  );
} else await run();
