// Always use local emulators. No production configuration or Google tokens.
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential, signOut
} from "firebase/auth";
import {
  connectFirestoreEmulator, getFirestore, doc, writeBatch, getDocFromServer,
  deleteDoc, runTransaction, updateDoc, Timestamp, onSnapshot
} from "firebase/firestore";
import { transition } from "../src/rides.js";

const apps = [];
const id = crypto.randomUUID();
async function client(name) {
  const app = initializeApp({ projectId: "demo-rideshare", apiKey: "demo-key" }, name);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const token = JSON.stringify({
    sub: name, name, email: name + "@example.com", email_verified: true
  });
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
  return { auth, db, uid: user.uid, ride: doc(db, "scheduledRides", id), phone: doc(db, "contacts", id) };
}

function change(c, action) {
  return runTransaction(c.db, async tx => {
    const data = (await tx.get(c.ride)).data();
    const departure = data.departure.toMillis();
    tx.update(c.ride, transition({ ...data, departure }, action, c.uid));
  });
}
const denied = request => assert.rejects(request, { code: "permission-denied" });

try {
  const [owner, a, b] = await Promise.all(["Driver", "Alice", "Bob"].map(client));
  const create = writeBatch(owner.db);
  create.set(owner.ride, {
    driver: owner.uid,
    name: "Driver",
    from: "East",
    to: "West",
    departure: Timestamp.fromMillis(Date.now() + 3600000),
    capacity: 1,
    price: 40,
    joined: [],
    left: [],
    cancelled: false
  });
  create.set(owner.phone, { phone: "9876543210" });
  await create.commit();
  await denied(deleteDoc(owner.phone));
  await denied(getDocFromServer(a.phone));
  await denied(updateDoc(a.ride, { capacity: 7 }));
  await denied(updateDoc(owner.ride, { joined: [owner.uid] }));
  await denied(deleteDoc(b.ride));

  const live = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error("Missing snapshot")), 15000);
    const stop = onSnapshot(owner.ride, snap => {
      if (snap.data()?.joined.length === 1) {
        clearTimeout(timeout);
        stop();
        resolve(snap.data().joined[0]);
      }
    }, reject);
  });
  const results = await Promise.allSettled([change(a, "book"), change(b, "book")]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  const [winner, other] = results[0].status === "fulfilled" ? [a, b] : [b, a];
  assert.equal(await live, winner.uid);
  assert.equal((await getDocFromServer(winner.phone)).data().phone, "9876543210");
  await denied(updateDoc(winner.ride, { joined: [winner.uid, winner.uid] }));
  await denied(updateDoc(other.ride, { joined: [winner.uid, other.uid] }));
  await denied(updateDoc(other.ride, { joined: [] }));
  await denied(deleteDoc(owner.ride));
  await change(winner, "leave");
  await denied(getDocFromServer(winner.phone));
  await change(owner, "cancel");
  await denied(updateDoc(other.ride, { joined: [other.uid] }));
  const remove = writeBatch(owner.db);
  remove.delete(owner.phone);
  remove.delete(owner.ride);
  await remove.commit();
  assert.equal((await getDocFromServer(a.ride)).exists(), false);
  await signOut(a.auth);
  await denied(getDocFromServer(a.ride));
  console.log("Firebase integration checks passed");
} finally {
  await Promise.all(apps.map(deleteApp));
}
