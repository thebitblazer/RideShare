import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { available, dateLabel, day, format } from "./rides";
import { getPhone } from "./firebase";

export function Avatar({ name }) {
  return <span className={"avatar tone" + (name.charCodeAt(0) % 4)}>{name.split(" ").slice(0, 2).map(s => s[0]).join("").toUpperCase()}</span>;
}

export function Search({ filters, update, places, now }) {
  function field(key) {
    return { value: filters[key], onChange: e => update({ ...filters, [key]: e.target.value }) };
  }
  return <>
    <datalist id="places">{places.map(p => <option key={p} value={p} />)}</datalist>
    <form className="search" onSubmit={e => { e.preventDefault(); document.querySelector("#results").scrollIntoView({ behavior: "smooth" }); }}>
      <label><Icon name="start" /><span>Leaving from<input list="places" placeholder="Pickup location" {...field("from")} /></span></label>
      <button type="button" className="round swap" aria-label="Swap locations" onClick={() => update({ ...filters, from: filters.to, to: filters.from })}><Icon name="swap" size={16} /></button>
      <label><Icon name="pin" /><span>Going to<input list="places" placeholder="Destination" {...field("to")} /></span></label>
      <label><Icon name="date" /><span>Travel date<input type="date" min={day(now)} {...field("date")} /></span></label>
      <button className="primary"><Icon name="search" />Search rides</button>
    </form>
  </>;
}

export function Ride({ ride: r, user, now, open, mine, tab }) {
  const owner = user?.uid === r.driver;
  const booked = r.joined.includes(user?.uid);
  const seats = available(r);
  const active = !mine || tab === "Upcoming";
  const manage = owner || booked || !active;
  return <article>
    <div className="time"><strong>{format(r.departure, { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase()}</strong><small>{dateLabel(r.departure, now)}</small></div>
    <div className="route"><strong>{r.from}</strong><strong>{r.to}</strong></div>
    <div className="driver"><Avatar name={r.name} /><span>{owner ? "You" : r.name}<small>{booked ? "Your driver" : "Driver"}</small></span></div>
    <span className="seats"><Icon name="people" size={17} />{active ? seats + " seat" + (seats === 1 ? "" : "s") + " left" : tab}</span>
    <div className="price"><strong>{r.price ? "₹" + r.price : "Free"}</strong><small>per seat</small></div>
    <button className="book" disabled={!manage && !seats} onClick={() => open(manage ? "details" : "book", r)}>{manage ? "Details" : seats ? "Book seat" : "Full"}<Icon name="arrow" size={16} /></button>
  </article>;
}

export function Modal({ title, children, close, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="title" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <div className="line"><h2 id="title">{title}</h2><button className="round" aria-label="Close" disabled={busy} onClick={close}><Icon name="close" /></button></div>
    <fieldset disabled={busy}>{children}</fieldset>
    {busy && <p role="status">Working…</p>}
  </dialog>;
}

export function Offer({ now, submit }) {
  const [error, setError] = useState("");
  function send(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const from = data.from.trim(), to = data.to.trim();
    const departure = Date.parse(data.date + "T" + data.time + ":00+05:30");
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) return setError("Choose two different locations.");
    if (!(departure > Date.now())) return setError("Select a future departure in Bengaluru time.");
    setError("");
    submit({ from, to, departure, capacity: Number(data.capacity), price: Number(data.price), phone: data.phone });
  }
  return <form className="stack" onSubmit={send}>
    <label>Pickup location<input name="from" maxLength="70" required list="places" placeholder="e.g. Indiranagar Metro" /></label>
    <label>Destination<input name="to" maxLength="70" required list="places" placeholder="e.g. ITPL, Whitefield" /></label>
    <div className="pair">
      <label>Date<input name="date" required type="date" min={day(now)} defaultValue={day(now)} /></label>
      <label>Time (IST)<input name="time" required type="time" /></label>
      <label>Seats<input name="capacity" required type="number" min="1" max="7" defaultValue="3" /></label>
      <label>₹ per seat<input name="price" required type="number" min="0" max="5000" placeholder="0 for free" /></label>
    </div>
    <label>Mobile number (+91)<input name="phone" type="tel" pattern="[6-9][0-9]{9}" required maxLength="10" placeholder="10-digit Indian mobile" /></label>
    <small>Only confirmed riders can access your number before departure. Settle any fare directly with them.</small>
    {error && <b role="alert">{error}</b>}
    <button className="primary">Publish ride</button>
  </form>;
}

export function Details({ ride: r, kind, user, now, open, run, close }) {
  const [phone, setPhone] = useState("");
  if (!r) return <p>This ride was removed.</p>;
  const owner = r.driver === user.uid, booked = r.joined.includes(user.uid);
  const active = !r.cancelled && r.departure > now;
  const actions = { book: "Confirm booking", leave: "Cancel booking", cancel: "Cancel ride", delete: "Delete ride" };
  return <div className="stack">
    <div className="route"><strong>{r.from}</strong><strong>{r.to}</strong></div>
    <div>{format(r.departure, { dateStyle: "medium", timeStyle: "short" })} IST · {r.name}</div>
    <div>₹{r.price} per seat · {available(r)} of {r.capacity} available</div>
    {kind === "details" ? <>
      {active && booked && (phone ? <a href={"tel:+91" + phone}>Call +91 {phone}</a> : <button onClick={() => run(async () => setPhone(await getPhone(r.id)))}>Show driver number</button>)}
      {active && owner && <div className="line">
        <button disabled={!available(r) || r.capacity === 1} onClick={() => run("decrease")}>− Seat</button>
        <button disabled={r.capacity >= 7} onClick={() => run("increase")}>+ Seat</button>
      </div>}
      {active && (owner || booked) && <button className="danger" onClick={() => open(owner ? "cancel" : "leave", r)}>Cancel {owner ? "ride" : "booking"}</button>}
      {owner && !r.joined.length && <button className="danger" onClick={() => open("delete", r)}>Delete ride</button>}
      {owner && !!r.joined.length && <small>Rides with passengers are kept for everyone’s trip history.</small>}
    </> : <>
      <small>{{ book: "Reserve one seat. Pay the driver directly for any fare.", leave: "Your seat will be released immediately.", cancel: "This will cancel the trip for all passengers.", delete: "This permanently removes the trip and contact details." }[kind]}</small>
      <button className={kind === "book" ? "primary" : "danger"} disabled={kind === "book" && (!available(r) || !active || booked)} onClick={() => run(kind)}>{actions[kind]}</button>
      <button onClick={close}>Go back</button>
    </>}
  </div>;
}
