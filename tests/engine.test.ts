import { test, expect } from "vitest";
import {
  assess,
  amount,
  audit,
  metadata,
  status,
  workItems,
} from "../src/engine";
import { seed, blank, example, standards } from "../src/model";
import { rank } from "../src/evidence";
import { validateAnswer } from "../src/smart";
const bid = () => seed().bids[0];
test("extract the canonical fields", () =>
  expect(metadata(bid())).toEqual({
    name: bid().name,
    location: bid().location,
    grade: "II",
  }));
test("VND normalization", () => {
  expect(amount("Tối thiểu 32.500.000.000 VNĐ")).toBeCloseTo(32.5);
  expect(amount("từ 12,5 tỷ đồng")).toBe(12.5);
  expect(amount("giá trị 65.000 triệu đồng")).toBe(65);
});
test("eligibility is independent from method quality", () => {
  const b = bid(),
    c = assess(b, example),
    a = audit(b, standards);
  expect(c.score).toBe(100);
  expect(c.checks).toHaveLength(6);
  expect(a.pending.map((x) => x.ref.page)).toEqual([2, 2, 4, 4, 1]);
  expect(a.pending.at(-1)?.ref.kind).toBe("boq");
  expect(a.coverage.filter((x) => x.match)).toHaveLength(2);
});
test("missing data is never a pass", () => {
  const partial = bid();
  partial.docs.hsmt!.pages.push("");
  expect(assess(partial, example).result).toBe("Cần kiểm tra");
  expect(status(partial, audit(partial, standards))).toBe("Thiếu dữ liệu");
  expect(assess(bid(), blank).result).toBe("Cần kiểm tra");
  expect(assess({ ...bid(), docs: {} }, example).score).toBe(null);
  expect(
    assess(bid(), { ...example, revenue: ["", "1000", "1000"] }).result,
  ).toBe("Cần kiểm tra");
});
test("contract count excludes small contracts, threshold inclusive", () => {
  expect(assess(bid(), { ...example, contracts: "60\n59" }).result).toBe(
    "Cần liên danh",
  );
  expect(assess(bid(), { ...example, contracts: "60\n60" }).result).toBe("Đạt");
  expect(assess(bid(), { ...example, years: "4" }).result).toBe("Không đạt");
});
test("300 pages, last-page violation and unknown TCVN", () => {
  const b = bid();
  b.docs.bptc!.pages = Array(299)
    .fill("Địa điểm: TP. Hồ Chí Minh")
    .concat("Cấp công trình: IV\nTCVN 9999:2000");
  expect(
    audit(b, standards)
      .pending.slice(0, 2)
      .map((x) => x.ref.page),
  ).toEqual([300, 300]);
});
test("review never changes underlying documents", () => {
  const b = bid(),
    copy = structuredClone(b.docs);
  for (const i of audit(b, standards).issues)
    b.reviews[i.id] = { state: "Đã xử lý", note: "", at: "" };
  expect(status(b, audit(b, standards))).toBe("Đã rà soát");
  expect(b.docs).toEqual(copy);
});
test("BOQ csv and negation", () => {
  const b = bid();
  b.docs.boq!.pages = ["STT,Tên công tác,Đơn vị\n1,Khoan cọc,m"];
  b.docs.bptc!.pages = ["Không thi công khoan cọc trong toàn bộ dự án này."];
  expect(workItems(b).map((x) => x.name)).toEqual(["Khoan cọc"]);
  expect(audit(b, standards).coverage[0].match).toBeUndefined();
});
test("retrieval and evidence guard", () => {
  const choices = rank(bid(), "Cọc khoan nhồi");
  expect(choices.some((x) => x.ref.page === 3)).toBe(true);
  const text = choices.map((x) => x.text);
  expect(validateAnswer({ index: 0, quote: text[0] }, text)).toBeTruthy();
  expect(
    validateAnswer({ index: 0, quote: "trích dẫn bịa đặt" }, text),
  ).toBeNull();
  expect(validateAnswer({ index: 9, quote: text[0] }, text)).toBeNull();
});
