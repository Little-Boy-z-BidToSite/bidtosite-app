import { test, expect } from "vitest";
import { seed } from "../src/model";
import { allocate, guarantee, preparationReport } from "../src/preparation";

const [a, b, c] = seed().bids;
Object.assign(a, {
  reviewHours: "6",
  priority: "9",
  guaranteeStart: "2027-01-08",
  guaranteeEnd: "2027-04-07",
  guaranteeDays: "90",
});
Object.assign(b, { reviewHours: "4", priority: "7" });
Object.assign(c, { reviewHours: "4", priority: "6" });

test("moving the bid deadline recalculates coverage", () => {
  expect(guarantee(a)).toMatchObject({ due: "07/04/2027", missing: 0 });
  expect(guarantee({ ...a, date: "2027-01-10" })).toMatchObject({
    due: "09/04/2027",
    missing: 2,
  });
});
test("inclusive UTC calculation across leap day", () => {
  expect(
    guarantee({
      ...a,
      date: "2028-02-28",
      guaranteeDays: "3",
      guaranteeStart: "2028-02-29",
      guaranteeEnd: "2028-02-29",
    }),
  ).toMatchObject({ due: "01/03/2028", missing: 2 });
});
test("entirely disjoint letter cannot cause more than 90 missing days", () => {
  for (const date of ["2026-01-01", "2028-01-01"])
    expect(guarantee({ ...a, date }).missing).toBe(90);
});
test("invalid inputs yield no coverage decision", () => {
  for (const patch of [
    { date: "2027-02-29" },
    { guaranteeDays: "0" },
    { guaranteeDays: "1.2" },
    { guaranteeEnd: "2026-01-01" },
    { guaranteeStart: "" },
  ])
    expect(guarantee({ ...a, ...patch }).missing).toBeUndefined();
});
test("choose the combination over the top-ranked individual", () => {
  const x = allocate([a, b, c], true, "6"),
    y = allocate([a, b, c], true, "8");
  expect(x.plan?.picked).toEqual([a]);
  expect(y.plan?.score).toBe(13);
  expect(y.plan?.picked.map((v) => v.id).sort()).toEqual([b.id, c.id].sort());
});
test("prefer more bids then fewer hours, independent of order", () => {
  const two = { ...a, priority: "13", reviewHours: "8" };
  const rows = [two, b, c];
  expect(allocate(rows, true, "8").plan?.picked.length).toBe(2);
  expect(allocate(rows, true, "8")).toEqual(
    allocate([...rows].reverse(), true, "8"),
  );
  expect(allocate([a, { ...b, priority: "9" }], true, "6").plan?.hours).toBe(4);
});
test("skip incomplete bids and isolate sample and No-Go", () => {
  const rows = [
    a,
    { ...b, sample: false },
    { ...c, decision: "No-Go · Không tham gia" },
    { ...a, code: "BAD", priority: "" },
  ];
  expect(allocate(rows, true, "10").plan?.score).toBe(9);
  expect(allocate(rows, true, "10").skipped).toEqual(["BAD"]);
  expect(allocate(rows, false, "8").plan?.score).toBe(7);
  expect(allocate(rows, false, "3").plan?.score).toBe(0);
  expect(allocate(rows, false, "600").plan).toBeUndefined();
});
test("match exhaustive subsets for 144 deterministic capacity scenarios", () => {
  for (let i = 0; i < 12; i++) {
    const bids = Array.from({ length: 6 }, (_, k) => ({
      ...a,
      id: String(k),
      code: "X" + k,
      reviewHours: String(((k * 5 + i * 3) % 9) + 1),
      priority: String(((k * 7 + i * 5) % 11) + 1),
    }));
    for (let hours = 1; hours <= 12; hours++) {
      const options = Array.from({ length: 64 }, (_, mask) =>
        bids.filter((_, k) => mask & (1 << k)),
      ).map((list) => ({
        count: list.length,
        score: list.reduce((s, v) => s + Number(v.priority), 0),
        hours: list.reduce((s, v) => s + Number(v.reviewHours), 0),
      }));
      const best = options
        .filter((v) => v.hours <= hours)
        .sort(
          (x, y) => y.score - x.score || y.count - x.count || x.hours - y.hours,
        )[0];
      const got = allocate(bids, true, String(hours)).plan!;
      expect({
        score: got.score,
        count: got.picked.length,
        hours: got.hours,
      }).toEqual(best);
      expect(new Set(got.picked).size).toBe(got.picked.length);
    }
  }
});
test("both outputs reach text export", () => {
  const text = preparationReport(
    { ...a, date: "2027-01-10" },
    [a, b, c],
    "8",
  ).join("\n");
  expect(text).toContain("Thiếu 2 ngày");
  expect(text).toContain("13 điểm");
});
