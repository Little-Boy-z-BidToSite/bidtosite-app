import { test, expect } from "vitest";
import { seed } from "../src/model";
import { lines } from "../src/engine";
import { rank } from "../src/evidence";
import { withDirective } from "../src/smart";

test("a reviewer can pin a separate notice while keeping two source references", () => {
  const b = seed().bids[0];
  b.docs.bptc!.pages = [
    "Bản 01. Lắp khe co giãn bằng bu lông neo.",
    "Bản 02. Lắp khe co giãn bằng thanh neo.",
    "Thi công theo bản 02.",
    "Lắp khe co giãn bằng bản thép.",
  ];
  const r = rank(b, "Lắp khe co giãn");
  const note = lines(b, "bptc")[2];
  expect(r).toHaveLength(3);
  expect(withDirective(r)).toBe(r);
  expect(withDirective(r, { ...note, text: "x".repeat(651) })).toBe(r);
  expect(withDirective(r, note).map((x) => x.ref)).toEqual([
    r[0].ref,
    r[1].ref,
    note,
  ]);
  expect(withDirective([], note)).toEqual([]);
  expect(
    withDirective(r, r[0].ref).filter((c) => c.ref.page === r[0].ref.page),
  ).toHaveLength(1);
});
