const paths = {
  search: "M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  start: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  swap: "M3 8h17l-4-4M21 16H4l4 4",
  date: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4M16 3v4M8 15h2",
  moon: "M21 14A9.5 9.5 0 0 1 10 3a9 9 0 0 0 11 11Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1",
  plus: "M5 12h14M12 5v14",
  close: "M6 6l12 12M6 18L18 6",
  car: "M3 18v2M21 18v2M2 17v-5l2-2 2-6h12l2 6 2 2v5H2M4 10h16M6 14h2M16 14h2",
  people: "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-1q0-5 7-5t7 5v1M17 5q5 3 0 6M19 15q3 1 3 5",
  arrow: "M2 12h19m-5-5 5 5-5 5",
  filter: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  sort: "M7 21V3L3 7M17 3v18l4-4",
  down: "M6 9l6 6 6-6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2"
};
export default function Icon({ name, size = 19 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
