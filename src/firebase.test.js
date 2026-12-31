import { changeRide, getPhone, login, logout, observeUser, publish, watchRides } from "./firebase";
import { initializeAuth, signInWithPopup, signOut } from "firebase/auth";
import { getDocFromServer, onSnapshot, runTransaction, Timestamp } from "firebase/firestore";

jest.mock("firebase/app", () => ({ initializeApp: () => "app" }));
jest.mock("firebase/auth", () => ({
  browserLocalPersistence: "local",
  indexedDBLocalPersistence: "indexeddb",
  browserPopupRedirectResolver: "popup",
  GoogleAuthProvider: jest.fn(),
  initializeAuth: jest.fn(),
  onAuthStateChanged: jest.fn(),
  signInWithPopup: jest.fn(),
  signOut: jest.fn()
}));
jest.mock("firebase/firestore", () => ({
  collection: (_, path) => path,
  doc: (parent, name, id) => ({ path: id ? name : parent, id: id || name || "new" }),
  runTransaction: jest.fn(),
  getFirestore: jest.fn(),
  onSnapshot: jest.fn(),
  getDocFromServer: jest.fn(),
  Timestamp: class Timestamp {
    constructor(ms) { this.ms = ms; }
    static fromMillis(ms) { return new Timestamp(ms); }
    toMillis() { return this.ms; }
  }
}));

test("a malformed document does not break the live feed", () => {
  const update = jest.fn();
  const stop = jest.fn();
  const departure = Timestamp.fromMillis(12345);
  const valid = {
    from: "West", to: "East", driver: "a", name: "Driver", departure,
    capacity: 2, joined: [], left: [], price: 10, cancelled: false
  };
  onSnapshot.mockImplementation((ref, options, next) => {
    next({
      docs: [{ data: () => ({ departure }) }, { id: "ride", data: () => valid }],
      metadata: { fromCache: false, hasPendingWrites: false }
    });
    return stop;
  });
  expect(watchRides(update, jest.fn())).toBe(stop);
  expect(update).toHaveBeenCalledWith([{ ...valid, id: "ride", departure: 12345 }], false, false);
});

test("missing contact details produce a readable error", async () => {
  getDocFromServer.mockResolvedValue({ data: () => undefined });
  await expect(getPhone("ride")).rejects.toThrow("unavailable");
});

test("Google popup uses the restored persistent session and signs out of it", async () => {
  initializeAuth.mockReturnValue("auth");
  observeUser(jest.fn(), jest.fn());
  observeUser(jest.fn(), jest.fn());
  expect(initializeAuth).toHaveBeenCalledTimes(1);
  expect(initializeAuth).toHaveBeenCalledWith("app", {
    persistence: ["indexeddb", "local"], popupRedirectResolver: "popup"
  });
  await login();
  expect(signInWithPopup).toHaveBeenCalledWith("auth", expect.anything());
  await logout();
  expect(signOut).toHaveBeenCalledWith("auth");
});

test("ride creation writes a separate contact in the same transaction", async () => {
  const set = jest.fn();
  runTransaction.mockImplementation((_, fn) => fn({ get: () => ({ exists: () => false }), set }));
  await publish({ departure: Date.now()+3600000, phone: "9876543210", capacity: 1 },
    { uid: "driver", displayName: "Driver" });
  expect(set.mock.calls[0][1]).not.toHaveProperty("phone");
  expect(set.mock.calls[1]).toEqual([{ path: "contacts", id: "new" }, { phone: "9876543210" }]);
});

test("two simultaneous bookings with optimistic retries commit only one seat", async () => {
  let data = {
    capacity: 1, joined: [], left: [], driver: "driver",
    departure: { toMillis: () => Date.now()+3600000 }
  };
  let attempts = 0;
  // Emulate Firestore's version check after both callbacks read the same snapshot.
  runTransaction.mockImplementation(async (_, fn) => {
    for (;;) {
      attempts++;
      const snapshot = data;
      let patch;
      await fn({
        get: () => ({ exists: () => true, data: () => snapshot }),
        update: (_, changes) => { patch = changes; }
      });
      if (data !== snapshot) continue;
      data = { ...data, ...patch };
      return;
    }
  });
  const outcomes = await Promise.allSettled(["a","b"].map(uid => changeRide("id","book",uid)));
  expect(attempts).toBe(3);
  expect(outcomes.filter(o => o.status === "fulfilled")).toHaveLength(1);
  expect(data.joined).toHaveLength(1);
});
