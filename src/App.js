import { useEffect, useState } from "react";
import { observeUser, login, logout, watchRides, changeRide, publish } from "./firebase";
import { available, clock, day, examples, status } from "./rides";
import { Avatar, Details, Modal, Offer, Ride, Search } from "./Views";
import Icon from "./Icon";
import "./App.css";

const empty = { from: "", to: "", date: "", time: "", price: "", seats: false };
const titles = { login: "Sign in to RideShare", profile: "Your profile", offer: "Offer a ride", book: "Book a seat", details: "Ride details", cancel: "Cancel this ride?", leave: "Cancel your booking?", delete: "Delete this ride?", filters: "Filters" };
const messages = { book: "Seat booked. See My rides for driver details.", cancel: "Ride cancelled.", leave: "Booking cancelled.", delete: "Ride deleted.", increase: "Seat added.", decrease: "Seat removed." };
function explain(error) {
  return ({
    "auth/popup-closed-by-user": "Sign-in closed. Try again when you’re ready.",
    "auth/popup-blocked": "Allow pop-ups for this site to sign in.",
    "auth/unauthorized-domain": "This domain needs approval in Firebase Authentication.",
    "auth/operation-not-allowed": "Enable Google sign-in in Firebase Authentication.",
    "auth/network-request-failed": "Couldn’t reach Google. Check your connection.",
    "permission-denied": "Access denied. Check your account, ride details and deployed Firestore rules.",
    unavailable: "Connection lost. Please try again."
  })[error.code] || (error.code ? "Something went wrong (" + error.code + "). Please retry." : error.message);
}

export default function App() {
  const [user, setUser] = useState();
  const [rides, setRides] = useState([]);
  const [sync, setSync] = useState("");
  const [retry, setRetry] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [samples, setSamples] = useState(() => examples(Date.now()));
  const [mine, setMine] = useState(false);
  const [tab, setTab] = useState("Upcoming");
  const [filters, update] = useState(empty);
  const [sort, setSort] = useState("Earliest first");
  const [modal, setModal] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, notify] = useState("");
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const { kind, id } = modal;
  const close = () => { setModal({}); setError(""); };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!user && samples[0].departure <= now) setSamples(examples(now));
  }, [now, samples, user]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const fail = e => { setMine(false); setModal({}); setUser(null); setRides([]); setSync(explain(e)); };
    try {
      return observeUser(u => {
        setUser(u); setRides([]); setMine(false); setTab("Upcoming"); update(empty);
        setSync(u ? "Connecting…" : ""); setModal({}); setError("");
      }, fail);
    } catch (e) { fail(e); }
  }, [retry]);
  useEffect(() => {
    if (!user) return;
    return watchRides((list, cached, pending) => {
      setRides(list);
      setSync(cached ? "Waiting for a server connection…" : pending ? "Saving changes…" : "");
    }, e => { setRides([]); setSync(explain(e)); });
  }, [user, retry]);

  function open(action, ride) {
    setError("");
    if (action === "offer" && user && sync) { notify("Wait for a live connection to publish."); return; }
    setModal(user || action === "filters" ? { kind: action, id: ride?.id } : { kind: "login" });
  }
  async function run(action, message) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (typeof action === "function") await action();
      else await changeRide(id, action, user.uid);
      if (message || messages[action]) {
        close(); notify(message || messages[action]);
      }
    } catch (e) { setError(explain(e)); } finally { setBusy(false); }
  }
  function navigate(personal) {
    if (personal && !user) return open("login");
    setMine(personal); setTab("Upcoming"); update(empty);
  }
  const source = user === undefined ? [] : user ? rides : samples;
  const places = [...new Set(source.flatMap(r => [r.from, r.to]))];
  const matches = (value, q) => value.toLowerCase().includes(q.trim().toLowerCase());
  const list = source.filter(r => {
    if (mine) return (r.driver === user.uid || r.joined.includes(user.uid) || r.left.includes(user.uid)) && status(r, user.uid, now) === tab;
    return !r.cancelled && r.departure > now && matches(r.from, filters.from) && matches(r.to, filters.to)
      && (!filters.date || day(r.departure) === filters.date) && clock(r.departure) >= filters.time
      && (!filters.price || r.price <= Number(filters.price)) && (!filters.seats || available(r) > 0);
  }).sort((a, b) => (sort === "Lowest price" && a.price - b.price) || (sort === "Most seats" && available(b) - available(a)) ||
    ((mine && tab === "Completed") ? -1 : 1) * (a.departure - b.departure));
  const filtered = Object.values(filters).some(Boolean);
  return <div className={dark ? "app dark" : "app"}>
    <header><div className="wrap bar">
      <button className="brand" onClick={() => navigate(false)}><img alt="" src="/mark.svg" />RideShare</button>
      <nav>{["Find rides", "My rides"].map((label, i) => <button key={label} className={mine === !!i ? "active" : ""} onClick={() => navigate(!!i)}><Icon name={i ? "car" : "search"} />{label}</button>)}</nav>
      <div className="tools">
        <button className="round" aria-label="Toggle theme" onClick={() => { localStorage.setItem("theme", dark ? "light" : "dark"); setDark(!dark); }}><Icon name={dark ? "sun" : "moon"} /></button>
        <button className="primary" disabled={user === undefined} onClick={() => open("offer")}><Icon name="plus" />Offer a ride</button>
        <button className="account" disabled={user === undefined} onClick={() => open("profile")}>{user ? <><Avatar name={user.displayName || "Rider"} /><Icon name="down" size={15} /></> : user === undefined ? "Loading…" : "Sign in"}</button>
      </div>
    </div></header>
    <main className="wrap">
      {!mine ? <><section className="hero">
        <div className="city"><Icon name="pin" size={16} />BENGALURU</div>
        <h1>Where to <em>today?</em></h1>
        <p>Share a ride, split the cost, skip the solo commute.</p>
      </section>
        <Search {...{ filters, update, places, now }} /></> : <>
          <h1>My rides</h1><div className="tabs">{["Upcoming", "Completed", "Cancelled"].map(t => <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
        </>}
      {sync && <div role="status" className="banner">{sync}<button disabled={busy} onClick={() => { setMine(false); setRides([]); setUser(undefined); setRetry(retry + 1); }}>Reconnect</button></div>}
      <section id="results">
        <div className="line heading"><h2>{mine ? tab + " rides" : "Available rides"} <span>{list.length}</span></h2>
          <div className="tools">
            {filtered && <button className="link" onClick={() => update(empty)}>Clear</button>}
            {!mine && <button className={filtered ? "active" : ""} onClick={() => open("filters")}><Icon name="filter" size={16} />Filters</button>}
            <label className="sort"><Icon name="sort" size={16} />{sort}<Icon name="down" size={14} /><select aria-label="Sort rides" value={sort} onChange={e => setSort(e.target.value)}>{["Earliest first", "Lowest price", "Most seats"].map(s => <option key={s}>{s}</option>)}</select></label>
          </div>
        </div>
        <small className="caption">{user === null ? "Sample rides · Sign in for live rides" : user && !sync ? "Live availability" : "Checking availability"} · Bengaluru time (IST)</small>
        {user !== undefined && list.map(ride => <Ride key={ride.id} {...{ ride, user, now, open, mine, tab }} />)}
        {!sync && user !== undefined && !list.length && <div className="empty"><Icon name="car" size={36} /><h2>{filtered ? "No matching rides" : mine ? "No " + tab.toLowerCase() + " rides" : "No upcoming rides yet"}</h2>
          <p>{filtered ? "Try another destination or travel date." : mine ? "Your trips as a driver or passenger appear here." : "Have a spare seat? Share your next trip."}</p>
          <button onClick={() => filtered ? update(empty) : mine ? navigate(false) : open("offer")}>{filtered ? "Clear filters" : mine ? "Find rides" : "Offer a ride"}</button></div>}
      </section>
    </main>
    {kind && <Modal {...{ close, busy }} title={titles[kind]}>
      {kind === "login" ? <div className="stack"><p>Continue with Google to see live rides, reserve seats and offer your own trips.</p><button className="primary" disabled={!!sync} onClick={() => run(login)}>Continue with Google</button>{sync && <small>{sync}</small>}</div> :
      kind === "profile" ? <div className="stack"><Avatar name={user.displayName || "Rider"} /><strong>{user.displayName}</strong>{user.email}<button onClick={() => run(logout, "Signed out.")}>Sign out</button></div> :
      kind === "offer" ? <Offer now={now} submit={data => run(async() => { await publish(data, user); navigate(true); }, "Ride published.")} /> :
      kind === "filters" ? <div className="stack">
        <label>Depart after (IST)<input type="time" value={filters.time} onChange={e => update({ ...filters, time: e.target.value })} /></label>
        <label>Maximum fare (₹)<input type="number" min="0" value={filters.price} onChange={e => update({ ...filters, price: e.target.value })} /></label>
        <label><input type="checkbox" checked={filters.seats} onChange={e => update({ ...filters, seats: e.target.checked })} /> Hide full rides</label>
        <button className="primary" onClick={close}>Show {list.length} rides</button><button onClick={() => update(empty)}>Clear filters</button></div> :
      <Details {...{ user, kind, open, now, run, close }} ride={rides.find(r => r.id === id)} />}
      {busy && sync && <p>{sync}</p>}
      {error && <p role="alert">{error}</p>}
    </Modal>}
    {notice && <div role="status" className="toast">{notice}</div>}
  </div>;
}
