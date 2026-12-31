import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import App from "./App";
import * as api from "./firebase";
import { available, day, status, transition } from "./rides";

jest.mock("./firebase", () => ({
  observeUser: jest.fn(),
  watchRides: jest.fn(),
  login: jest.fn(),
  logout: jest.fn(),
  changeRide: jest.fn(),
  publish: jest.fn()
}));

const ride = { id: "r1",
  driver: "owner",
  name: "A Driver",
  from: "Central",
  to: "East",
  capacity: 1,
  joined: [],
  left: [],
  price: 80,
  cancelled: false,
  departure: Date.now() + 3600000 };
const user = { uid: "rider", displayName: "Test Rider" };
const click = text => fireEvent.click(screen.getByRole("button", { name: text }));

test("session restore, login, real-time changes, confirmation and logout", async() => {
  let auth, snapshot;
  const stop = jest.fn();
  api.observeUser.mockImplementation(change => { auth = change; change(null); });
  api.watchRides.mockImplementation(update => { snapshot = update; update([ride]); return stop; });
  api.login.mockImplementation(async() => auth(user));
  api.logout.mockImplementation(async() => auth(null));
  render(<App />);
  expect(api.watchRides).not.toHaveBeenCalled();
  click("Sign in");
  click("Continue with Google");
  await screen.findByText("Central");
  click("Book seat");
  expect(api.changeRide).not.toHaveBeenCalled();
  click("Confirm booking");
  await waitFor(() => expect(api.changeRide).toHaveBeenCalledWith("r1", "book", "rider"));
  act(() => snapshot([{ ...ride, joined: ["rider"] }]));
  click("My rides");
  click("Details");
  click("Cancel booking");
  click("Cancel booking");
  await waitFor(() => expect(api.changeRide).toHaveBeenCalledWith("r1", "leave", "rider"));
  act(() => snapshot([{ ...ride, left: ["rider"] }]));
  click("Cancelled");
  expect(screen.getByText("Central")).toBeInTheDocument();
  click("TR");
  click("Sign out");
  await screen.findByText("Sign in");
  expect(stop).toHaveBeenCalled();
  expect(screen.queryByText("Central")).toBeNull();
});

test("restored driver publishes a future IST ride and can delete an empty trip", async() => {
  api.observeUser.mockImplementation(change => { change({ ...user, uid: "owner" }); });
  api.watchRides.mockImplementation(update => { update([ride]); });
  render(<App />);
  click("Offer a ride");
  const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fill("Pickup location", "West");
  fill("Destination", "South");
  fill("Date", "2099-02-01");
  fill("Time (IST)", "10:30");
  fill("₹ per seat", "20");
  fill("Mobile number (+91)", "9876543210");
  click("Publish ride");
  await screen.findByText("Ride published.");
  expect(api.publish).toHaveBeenCalledWith(expect.objectContaining({ departure: Date.parse("2099-02-01T05:00Z"), capacity: 3 }), expect.objectContaining({ uid: "owner" }));
  click("Details");
  click("Delete ride");
  click("Delete ride");
  await screen.findByText("Ride deleted.");
  expect(api.changeRide).toHaveBeenCalledWith("r1", "delete", "owner");
});

test("a retried transaction rejects the loser of the final seat and duplicate requests", () => {
  const full = { ...ride, ...transition(ride, "book", "a") };
  expect(available(full)).toBe(0);
  for (const id of ["a", "b"])expect(() => transition(full, "book", id)).toThrow();
  expect(() => transition(full, "delete", "owner")).toThrow();
  expect(() => transition(full, "leave", "b")).toThrow();
  const released = { ...full, ...transition(full, "leave", "a") };
  expect(available(released)).toBe(1);
  expect(status(released, "a", Date.now())).toBe("Cancelled");
  expect(transition(released, "book", "a").left).toEqual([]);
  expect(() => transition(released, "leave", "a")).toThrow();
});

test("ownership, capacity and time boundaries", () => {
  for (const action of ["increase", "decrease", "delete", "cancel"])
    expect(() => transition(ride, action, "a")).toThrow();
  expect(() => transition(ride, "book", "owner")).toThrow();
  expect(() => transition(ride, "decrease", "owner")).toThrow();
  expect(transition(ride, "increase", "owner")).toEqual({ capacity: 2 });
  expect(() => transition({ ...ride, cancelled: true }, "book", "a")).toThrow();
  expect(() => transition({ ...ride, departure: 0 }, "book", "a")).toThrow();
  expect(status(ride, "a", ride.departure)).toBe("Completed");
  expect(day(Date.parse("2026-12-31T18:30Z"))).toBe("2027-01-01");
});
// jsdom lacks the native dialog methods used in Edge.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function() { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function() { this.removeAttribute("open"); };
});
