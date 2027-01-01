import { readFileSync } from "node:fs";
import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertFails,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
let env: RulesTestEnvironment;
function context(uid: string) {
  return env.authenticatedContext(uid).firestore();
}
function payload() {
  return {
    name: "Household",
    dataJSON: JSON.stringify({ revision: 0 }),
    revision: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}
before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-flexspace",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
});
after(async () => {
  await env.cleanup();
});
test("all devices can list and open household budgets without invitations", async () => {
  const desktop = context("desktop"),
    phone = context("phone");
  await setDoc(doc(desktop, "flowBudgets", "household"), payload());
  assert.equal((await getDocs(collection(phone, "flowBudgets"))).size, 1);
  assert.equal(
    (await getDoc(doc(phone, "flowBudgets", "household"))).data()?.name,
    "Household",
  );
});
test("the selected household budget is shared across devices", async () => {
  const desktop = context("desktop"),
    phone = context("phone");
  await setDoc(doc(desktop, "flowBudgetWorkspace", "household"), {
    activeBudgetId: "household",
  });
  assert.equal(
    (await getDoc(doc(phone, "flowBudgetWorkspace", "household"))).data()
      ?.activeBudgetId,
    "household",
  );
});
test("a second device can save the same budget while stale revisions are rejected", async () => {
  const desktop = context("desktop"),
    phone = context("phone");
  await setDoc(doc(desktop, "flowBudgets", "household"), payload());
  await updateDoc(doc(phone, "flowBudgets", "household"), {
    dataJSON: JSON.stringify({ revision: 1 }),
    revision: 1,
    updatedAt: serverTimestamp(),
  });
  assert.equal(
    (await getDoc(doc(desktop, "flowBudgets", "household"))).data()?.revision,
    1,
  );
  await assertFails(
    updateDoc(doc(desktop, "flowBudgets", "household"), {
      dataJSON: "{}",
      revision: 1,
      updatedAt: serverTimestamp(),
    }),
  );
});
test("existing budgets remain accessible regardless of their former owner metadata", async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), "flowBudgets", "old"), {
      ...payload(),
      ownerId: "old-device",
      accessKey: "a".repeat(64),
    });
  });
  const phone = context("new-phone");
  assert.equal(
    (await getDoc(doc(phone, "flowBudgets", "old"))).data()?.name,
    "Household",
  );
  await updateDoc(doc(phone, "flowBudgets", "old"), {
    dataJSON: JSON.stringify({ revision: 1 }),
    revision: 1,
    updatedAt: serverTimestamp(),
  });
});
test("invalid budget documents and destructive deletes remain rejected", async () => {
  const db = context("desktop");
  await assertFails(
    setDoc(doc(db, "flowBudgets", "invalid"), { name: "Missing budget data" }),
  );
  await assertFails(
    getDocs(
      collection(env.unauthenticatedContext().firestore(), "flowBudgets"),
    ),
  );
});
test("EWO devices are owner-only and sender keys stay private", async () => {
  const a = context("phone"),
    b = context("other");
  const ref = doc(a, "ewo_devices/phone");
  const data = {
    time: "07:00",
    fields: ["feels", "chance"],
    enabledAt: serverTimestamp(),
    subscription: {
      endpoint: "https://fcm.googleapis.com/example",
      keys: { auth: "x".repeat(22), p256dh: "a".repeat(87) },
    },
  };
  await setDoc(ref, data);
  assert.ok((await getDoc(ref)).exists());
  await assertFails(getDoc(doc(b, "ewo_devices/phone")));
  await assertFails(setDoc(doc(b, "ewo_devices/phone"), data));
  await assertFails(getDocs(collection(a, "ewo_devices")));
  await assertFails(getDoc(doc(a, "ewo_private/vapid")));
  await assertFails(setDoc(doc(a, "ewo_config/push"), { publicKey: "x" }));
  await assertFails(setDoc(ref, { ...data, time: "27:15" }));
});
test("CarMatch partners can share their board and outsiders cannot read or overwrite it", async () => {
  await env.withSecurityRulesDisabled(async (c) =>
    setDoc(doc(c.firestore(), "sessions/car"), {
      partnerIds: ["nick", "emily"],
    }),
  );
  const path = "sessions/car/scratchpads/shared";
  const payload = {
    state: "sample",
    profile: "Nick",
    updatedAt: serverTimestamp(),
  };
  await setDoc(doc(context("nick"), path), payload);
  const emily = doc(context("emily"), path);
  assert.equal((await getDoc(emily)).get("state"), "sample");
  await setDoc(emily, { ...payload, profile: "Emily" });
  await assertFails(getDoc(doc(context("visitor"), path)));
  await assertFails(setDoc(doc(context("visitor"), path), payload));
  await assertFails(setDoc(emily, { ...payload, profile: "Other" }));
});

test("vehicle data and command creation require a verified allowlisted Google account", async () => {
  const email = "owner@example.test";
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), "ev_config/access"), { emails: [email] });
  });
  const google = (address: string, verified = true) => env.authenticatedContext(address, {
    email: address, email_verified: verified, firebase: { sign_in_provider: "google.com" },
  }).firestore();
  const owner = google(email);
  const command = { action: "lock", status: "pending", temperature: 21, expires_at: Timestamp.fromMillis(Date.now()+900000), created_at: serverTimestamp(), requested_by: email };
  await getDoc(doc(owner, "ev/latest"));
  await setDoc(doc(owner, "ev_commands/valid"), command);
  for (const db of [env.unauthenticatedContext().firestore(), google("other@example.test"), google(email, false)]) {
    await assertFails(getDoc(doc(db, "ev/latest")));
    await assertFails(getDocs(collection(db, "ev_history")));
    await assertFails(setDoc(doc(db, "ev_commands/invalid"), command));
  }
  await assertFails(setDoc(doc(owner, "ev/latest"), { is_locked: true }));
  await assertFails(setDoc(doc(owner, "ev_config/access"), { emails: [email] }));
  await assertFails(updateDoc(doc(owner, "ev_commands/valid"), { status: "completed" }));
  await assertFails(setDoc(doc(owner, "ev_commands/spoof"), { ...command, requested_by: "other@example.test" }));
});
test("EV history, preferences and push devices enforce household access",async()=>{
 const email="driver@example.com";
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),"ev_config/access"),{emails:[email]}));
 const member=env.authenticatedContext("driver",{email,email_verified:true,firebase:{sign_in_provider:"google.com"}}).firestore();
 const prefs={target:80,station:"All stations"};
 await setDoc(doc(member,"ev_config/preferences"),prefs);
 await assertFails(setDoc(doc(member,"ev_config/preferences"),{...prefs,target:-1}));
 await assertFails(getDoc(doc(context("other"),"ev_config/preferences")));
 await assertFails(getDoc(doc(context("other"),"ev/latest")));
 await assertFails(getDocs(collection(context("other"),"ev_history")));
 await assertFails(getDoc(doc(member,"ev_devices/other")));
 await assertFails(setDoc(doc(member,"ev/latest"),{ev_battery_percentage:100}));
});

test("Oura rows and sync state belong exclusively to the verified Google UID",async()=>{
 const google=(uid:string)=>env.authenticatedContext(uid,{email_verified:true,firebase:{sign_in_provider:"google.com"}}).firestore();
 for(const kind of ["oura_daily","oura_workouts","oura_meta"]){
 const path="oura_users/first/"+kind;
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),path,"sample"),{day:"2025-01-01"}));
 assert.equal((await getDocs(collection(google("first"),path))).size,1);
 await assertFails(getDocs(collection(google("second"),path)));
 await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),path,"sample")));
 await assertFails(setDoc(doc(google("first"),path,"sample"),{day:"changed"}));
 }
 await assertFails(getDoc(doc(google("first"),"oura_users/first/oura_secrets/oauth")));
 await assertFails(setDoc(doc(google("first"),"oura_users/first/oura_secrets/oauth"),{refresh_token:"invalid"}));
});
