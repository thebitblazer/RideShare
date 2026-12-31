export const available = r => Math.max(0, r.capacity - r.joined.length);
export function transition(r, action, uid) {
  const owner = r.driver === uid;
  const booked = r.joined.includes(uid);
  const withoutMe = id => id !== uid;
  if (action === "delete" && owner && !r.joined.length) return null;
  if (r.cancelled || r.departure <= Date.now()) throw new Error("This ride is no longer active.");
  if (owner) {
    if (action === "cancel") return { cancelled: true };
    if (action === "increase" && r.capacity < 7) return { capacity: r.capacity + 1 };
    if (action === "decrease" && r.capacity > 1 && available(r) > 0) return { capacity: r.capacity - 1 };
  } else {
    if (action === "book" && !booked && available(r) > 0)
      return { joined: [...r.joined, uid], left: r.left.filter(withoutMe) };
    if (action === "leave" && booked)
      return { joined: r.joined.filter(withoutMe), left: [...r.left, uid] };
  }
  throw new Error("Seats or booking details changed. Check the latest ride and try again.");
}

export function status(r, uid, now) {
  if (r.cancelled || r.left.includes(uid)) return "Cancelled";
  return r.departure <= now ? "Completed" : "Upcoming";
}

export const day = ms => new Date(ms + 19800000).toISOString().slice(0, 10);
export const clock = ms => new Date(ms + 19800000).toISOString().slice(11, 16);
export const format = (ms, options) => new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...options });
export const dateLabel = (ms, now) => day(ms) === day(now) ? "Today" :
  day(ms) === day(now + 86400000) ? "Tomorrow" : format(ms, { day: "numeric", month: "short", year: "numeric" });

export function examples(now) {
  return [
    ["Indiranagar", "Whitefield", "Arjun Rao", 80, 2],
    ["Koramangala", "Electronic City", "Nisha Menon", 100, 3],
    ["HSR Layout", "Manyata Tech Park", "Rahul Kumar", 120, 1],
    ["Marathahalli", "Kempegowda Airport", "Diya Shah", 250, 2],
    ["Jayanagar", "Whitefield", "Aditi Reddy", 110, 3]
  ].map(([from, to, name, price, capacity], id) => ({
    id: String(id),
    from,
    to,
    name,
    price,
    capacity,
    driver: "example",
    joined: [],
    left: [],
    departure: (Math.ceil(now / 1800000) + 1 + id * 2) * 1800000
  }));
}
