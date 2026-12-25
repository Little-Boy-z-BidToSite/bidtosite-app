import { expect, test } from "vitest";
import { checkedSuggestion, revisionPolicy } from "../src/smart";
const a = "Bản 01. Lắp khe co giãn bằng bu lông neo.";
const b = "Bản 02. Lắp khe co giãn bằng thanh neo.";
const note = "Chỉ dẫn hiện hành yêu cầu triển khai theo bản 02.";
test("pending, proposed or conditional text cannot authorize an AI suggestion", () => {
  for (const notice of [
    "Bản 02 đang trong giai đoạn xem xét.",
    "Bản 02 đang chờ phê duyệt.",
    "Dự kiến áp dụng bản 02.",
    "Nếu được duyệt thì áp dụng bản 02.",
    "Xin phê duyệt bản 02.",
  ]) {
    expect(revisionPolicy([a, b, notice], true).kind).toBe("manual");
    expect(
      checkedSuggestion(
        { index: 1, quote: b, support: notice },
        [a, b, notice],
        true,
      ),
    ).toBeNull();
  }
});
test("known formats and absent releases never need a model", () => {
  for (const pair of [
    [a, b],
    [b, a],
  ])
    for (const ref of ["01", "02", "03"]) {
      for (const text of [
        "Thông báo chọn bản " + ref + " cho công tác này.",
        "Hồ sơ thi công căn cứ vào lần phát hành " + ref + ".",
        "Bản " +
          (ref === "01" ? "02" : "01") +
          " chỉ dùng để đối chiếu. Thi công theo bản " +
          ref +
          ".",
      ]) {
        expect(revisionPolicy([...pair, text], true)).toEqual(
          ref === "03"
            ? { kind: "manual" }
            : { kind: "local", index: pair.indexOf(ref === "01" ? a : b) },
        );
      }
    }
});
test("reject conflicts, missing directives, withdrawals and duplicate IDs", () => {
  for (const texts of [
    [a, b],
    [a, b, "Không áp dụng bản 02."],
    [a, b, "Bản 02 chỉ dùng để đối chiếu. Thi công theo bản 02."],
    [a, b, "Thi công theo bản 02 hoặc bản 01"],
    [a, b, "Bản 02 đã bị hủy."],
    [b, b, note],
    [a + " " + b, b, note],
    [a, b, "Thi công theo bản 04."],
  ]) {
    expect(revisionPolicy(texts, texts.length > 2).kind).toBe("manual");
  }
  expect(
    revisionPolicy([a, b, "Chọn bản 02."], true, ["", "Đã hủy"]).kind,
  ).toBe("manual");
});
test("the quote and the pinned source must agree on an unfamiliar phrase", () => {
  const texts = [a, b, note],
    valid = { index: 1, quote: b, support: note };
  expect(checkedSuggestion(valid, texts, true)).toEqual(valid);
  for (const bad of [
    { ...valid, index: 0, quote: a },
    { ...valid, index: 2, quote: note },
    { ...valid, support: "Bản 02" },
    { ...valid, quote: "Câu bịa đặt không có trong hồ sơ." },
    null,
    {},
  ]) {
    expect(checkedSuggestion(bad, texts, true)).toBeNull();
  }
  expect(checkedSuggestion(valid, texts, true, ["", "Đã hủy"])).toBeNull();
});
