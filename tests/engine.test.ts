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
test("Vietnamese decimal billions retain the third decimal digit", () => {
  expect(amount("tối thiểu 4,453 tỷ đồng")).toBeCloseTo(4.453, 6);
  expect(amount("17,286 tỉ")).toBeCloseTo(17.286, 6);
  expect(amount("1.234,567 tỷ đồng")).toBeCloseTo(1234.567, 6);
  expect(amount("4.453.000.000 đồng")).toBeCloseTo(4.453, 6);
  expect(amount("4.453 triệu đồng")).toBeCloseTo(4.453, 6);
});
test("public figures replayed in a synthetic one-threshold invitation", () => {
  const b = bid();
  b.docs.hsmt!.pages = ["Giá trị hợp đồng tương tự tối thiểu 4,453 tỷ đồng."];
  const check = (contracts: string) => assess(b, { ...example, contracts });
  expect(check("17,286").result).toBe("Đạt");
  expect(check("4,453").result).toBe("Đạt");
  expect(check("4,452").result).toBe("Cần liên danh");
  expect(check("0,248").result).toBe("Cần liên danh");
  expect(check("").result).toBe("Cần kiểm tra");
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
test("continue a turnover requirement across line wraps and a split year range", () => {
  const b = bid();
  b.docs.hsmt!.pages = [
    "Doanh thu bình quân hàng năm\ncủa 03 năm (2021-2022-\n2023) tối thiểu là\n750.000.000 VND.",
  ];
  const r = assess(b, { ...example, revenue: ["0,74", "0,75", "0,76"] });
  expect(r.checks[0].required).toBe("0,75 tỷ");
  expect(r.checks[0].pass).toBe(true);
  expect(r.checks[0].ref.page).toBe(1);
});
test.each([
  ["Doanh thu bình quân 3 năm", "tối thiểu là 750.000.000 VND"],
  ["Doanh thu bình quân 3 năm\n2. Mức tối thiểu là 750.000.000 VND"],
  ["Doanh thu bình quân 3 năm\nBảo đảm dự thầu tối thiểu là 750.000.000 VND"],
  ["Doanh thu bình quân 5 năm\ntối thiểu là 750.000.000 VND"],
])(
  "a nearby number cannot fill a missing revenue threshold: %s",
  (...pages) => {
    const b = bid();
    b.docs.hsmt!.pages = pages;
    expect(assess(b, example).checks[0].pass).toBeNull();
  },
);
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
test.each([
  "Phương án đã hủy: Cống hộp được lắp dọc tuyến bằng cần trục.",
  "Cống hộp chỉ được tính trong bảng đơn giá của gói.",
  "Cống hộp\nNội dung này đã bị thu hồi theo văn bản điều chỉnh.",
  "Cống hộp\nChi phí theo bảng tiên lượng được duyệt.",
  "Không áp dụng biện pháp lắp cống hộp trong giai đoạn này.",
  "Mục 2. Phương án hết hiệu lực\nCống hộp được lắp bằng cần trục và kiểm tra sau lắp.",
])("do not treat inactive or price-only evidence as a method: %s", (line) => {
  const b = bid();
  b.docs.boq!.pages = ["1,Cống hộp,m"];
  b.docs.bptc!.pages = [line];
  expect(audit(b, standards).coverage[0].match).toBeUndefined();
  expect(
    validateAnswer({ index: 0, quote: line.slice(-20) }, [line]),
  ).toBeNull();
});
test("a later active method survives a separate withdrawn section", () => {
  const b = bid();
  b.docs.boq!.pages = ["1,Cống hộp,m"];
  b.docs.bptc!.pages = [
    "Phần I. Phương án đã hủy\nCống hộp được ghép bằng tay theo kế hoạch cũ.",
    "Phần II. Phương án thay thế\nCống hộp\nDùng cần trục đặt từng đốt và kiểm tra mối nối.",
  ];
  expect(audit(b, standards).coverage[0].match?.page).toBe(2);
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
