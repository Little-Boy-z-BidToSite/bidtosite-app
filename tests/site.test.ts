import { it, expect } from "vitest";
import {
  demoSite as d,
  inspect,
  change,
  sign,
  siteReport,
  clauses,
  payer,
} from "../src/site";
it("reads wrapped text and changes the question", () => {
  const [c] = clauses({
    name: "A.pdf",
    unit: "Trang",
    pages: ["", "Mở đầu. Chủ đầu tư chịu chi phí trung\nchuyển. Xong."],
  });
  const r = inspect({ ...d, ...c });
  expect(r.question).toContain("A.pdf · 2 — Chủ đầu tư");
  expect(r.question).toContain("Sang tải tại đâu");
  expect(r.fee).toBe(0);
  expect(payer("Nhà thầu không chịu phí trung chuyển")).toBe("");
  expect(payer("Nhà thầu và chủ đầu tư chịu phí trung chuyển")).toBe("");
});
it("calculates incremental cost and profit at the same baseline", () => {
  expect(inspect(d)).toMatchObject({
    fee: 60000000,
    profit: 190000000,
    margin: "3,8%",
    gap: 2,
  });
  expect(
    inspect({ ...d, scope: "included", quote: "Đã bao gồm phí trung chuyển" }),
  ).toMatchObject({ fee: 0, profit: 250000000, margin: "5%" });
  expect(inspect({ ...d, access: "direct" }).fee).toBe(0);
});
for (const patch of [
  { verified: false },
  { checked: false },
  { location: "" },
  { page: "0" },
  { depot: "" },
  { leg: "X" },
  { current: "BG2" },
  { unit: "đ/m³" },
  { scope: "included" },
  { quote: "Đã bao gồm phí trung chuyển, trừ 2 tấn" },
  { quote: "Chưa rõ" },
  { rate: "4e5" },
  { tons: "-5" },
  { rate: "9007199254740991" },
]) {
  it("holds VT " + JSON.stringify(patch), () => {
    const s = { ...d, ...patch };
    expect(inspect(s)).toMatchObject({ fee: null, margin: null, gap: 2 });
    expect(sign(s, "vt", "A").vt).toBeUndefined();
  });
}
it("checks productive time and permits independently", () => {
  expect(inspect({ ...d, hours: "31" }).gap).toBe(3);
  expect(inspect({ ...d, nights: "0" }).gap).toBe(10);
  for (const patch of [
    { permit: "" },
    { hoursChecked: false },
    { limit: "0" },
    { limit: "25" },
    { nights: "2.5" },
  ])
    expect(inspect({ ...d, ...patch })).toMatchObject({
      gap: null,
      fee: 60000000,
    });
});
it("invalidates only affected signoff, including after reverting", () => {
  const s = sign(sign(d, "tc", "KS"), "vt", "QS");
  const next = change(s, { quote: "" });
  expect(next.vt).toBeUndefined();
  expect(change(next, { quote: d.quote }).vt).toBeUndefined();
  expect(next.tc).toEqual(s.tc);
  expect(siteReport(next).join(" ")).toContain("VT-07 mở lại");
  const y = change(s, { limit: "5" });
  expect(y.vt).toEqual(s.vt);
  expect(y.tc).toBeUndefined();
  expect(sign(d, "vt", "  ").vt).toBeUndefined();
});
