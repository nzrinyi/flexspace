import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { sendNotification } from "web-push";
import { trustedEndpoint } from "./briefing.js";
import { evaluate } from "./vehicleAlerts.js";
initializeApp({
  credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
});
const db = getFirestore(),
  devices = await db.collection("ev_devices").get();
if (!devices.empty) {
  const [latest, allow, prefs, keys] = await db.getAll(
    ...[
      "ev/latest",
      "ev_config/access",
      "ev_config/preferences",
      "ewo_private/vapid",
    ].map((p) => db.doc(p)),
  );
  for (const device of devices.docs) {
    const account = await getAuth()
        .getUser(device.id)
        .catch((e) => {
          if (e.code === "auth/user-not-found") return null;
          throw Error("Cannot verify vehicle notification recipient.");
        }),
      d = device.data();
    if (
      !account?.emailVerified ||
      account.disabled ||
      !allow.get("emails")?.includes(account.email) ||
      !trustedEndpoint(d.subscription?.endpoint)
    )
      continue;
    const ledger = db.doc("ev_private/notification-" + device.id);
    const result = await db.runTransaction(async (tx) => {
      const [old, current] = await tx.getAll(ledger, device.ref);
      if (!current.updateTime?.isEqual(device.updateTime)) return null;
      const now = Date.now(),
        hour = +new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          timeZone: "America/Toronto",
        }).format(now);
      const result = evaluate(
        d,
        latest.data() ?? {},
        old.data() ?? {},
        prefs.get("target") ?? 80,
        now,
        hour,
      );
      if (result) tx.set(ledger, result.state);
      return result;
    });
    if (result?.messages.length) {
      try {
        await sendNotification(
          d.subscription,
          JSON.stringify({
            app: "niro",
            body: result.messages.join(" "),
            date: result.state.time,
          }),
          {
            vapidDetails: {
              ...keys.data(),
              subject: "https://flexspace-1.web.app/niro/",
            },
            TTL: 900,
            timeout: 15000,
          },
        );
      } catch (e) {
        if ([404, 410].includes(e.statusCode))
          await device.ref.delete({ lastUpdateTime: device.updateTime });
        else throw Error("Vehicle push delivery failed.");
      }
    }
  }
}
