import { expect, test } from "vitest";
import { seed } from "../src/model";
import { schedule, priceCheck, planningReport } from "../src/planning";
const [a, b] = seed().bids;
a.equipment = " M01 ;10/01/2027;15/01/2027";
b.equipment = "m01;15/01/2027;20/01/2027";
const price = "A01;10;120000;1220000\nB02;5;80000;380000";
test("same-day overlap is symmetric, names both sources", () => {
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const r = schedule(x, [x, y]);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain(y.code);
    expect(r.warnings[0]).toContain("15/01/2027");
    expect(r.missing).toEqual([]);
  }
});
test("other machines or disjoint days clear the warning", () => {
  for (const equipment of [
    "M02;15/01/2027;20/01/2027",
    "M01;16/01/2027;20/01/2027",
  ]) {
    expect(schedule(a, [a, { ...b, equipment }]).warnings).toEqual([]);
  }
});
test("No-Go and sample isolation work both ways", () => {
  for (const x of [
    { ...a, sample: false },
    { ...a, decision: "No-Go · Không tham gia" },
  ]) {
    expect(schedule(x, [b]).warnings).toEqual([]);
    expect(schedule(b, [x]).warnings).toEqual([]);
  }
});
test("missing, impossible and reverse dates require review", () => {
  for (const equipment of [
    "",
    "M01;20/01/2027;10/01/2027",
    "M01;29/02/2027;01/03/2027",
    "M01;;",
  ]) {
    expect(schedule(a, [{ ...b, equipment }]).missing.length).toBeGreaterThan(
      0,
    );
  }
});
test("TSV input handles leap days and multiple machines", () => {
  const x = { ...a, equipment: "M02\t28/02/2028\t01/03/2028\n" + a.equipment };
  expect(
    schedule(x, [{ ...b, equipment: "M02;29/02/2028;02/03/2028" }]).warnings[0],
  ).toContain("29/02/2028 – 01/03/2028");
});
test("offsetting errors cannot hide behind a matching total", () => {
  const r = priceCheck(price);
  expect(r.warnings).toHaveLength(2);
  expect(r.warnings[0]).toContain("+20.000 đ");
  expect(r.warnings[1]).toContain("-20.000 đ");
  expect(r.rows.at(-1)).toContain("1.600.000 đ · tính lại 1.600.000 đ");
});
test("quantity math uses exact decimal VND", () => {
  const r = priceCheck(
    "A01\t1,25\t1000\t1250\nB;2;99999999999999999;199999999999999998",
  );
  expect(r.missing).toEqual([]);
  expect(r.warnings).toEqual([]);
});
test("ambiguous amounts, missing fields, duplicate IDs and fractional VND block totals", () => {
  for (const raw of [
    "",
    "A;1;1;",
    "A;1;0;0\nA;2;0;0",
    "A;1.000;5;5000",
    "A;0,5;1;0",
    "A;1;-1;1",
  ]) {
    const r = priceCheck(raw);
    expect(r.missing.length).toBeGreaterThan(0);
    expect(r.rows.some((x) => x.startsWith("Tổng"))).toBe(false);
  }
});
test("exports both checks without changing the eligibility decision", () => {
  const x = { ...a, quotation: price, decision: "Go · Tham gia" };
  const report = planningReport(x, [x, b]).join("\n");
  expect(report).toContain("M01 trùng");
  expect(report).toContain("B02 · tính lại 400.000 đ");
  expect(x.decision).toBe("Go · Tham gia");
});
