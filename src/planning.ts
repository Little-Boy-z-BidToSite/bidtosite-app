import type { Bid } from "./model";

type Slot = { machine: string; start: string; end: string; line: number };
type Result = { rows: string[]; warnings: string[]; missing: string[] };
const result = (): Result => ({ rows: [], warnings: [], missing: [] });
const cells = (text = "") =>
  text
    .split(/\r?\n/)
    .map((s, i) => ({
      line: i + 1,
      fields: s.split(/[;\t]/).map((v) => v.trim()),
      blank: !s.trim(),
    }))
    .filter((r) => !r.blank);
const date = (v: string) => {
  const parts = v.match(/^(\d{2})\/(\d{2})\/([1-9]\d{3})$/);
  if (!parts) return;
  const iso = [parts[3], parts[2], parts[1]].join("-");
  const value = new Date(iso + "T00:00:00Z");
  if (
    Number.isFinite(value.valueOf()) &&
    value.toISOString().slice(0, 10) === iso
  )
    return iso;
};
const show = (iso: string) => iso.split("-").reverse().join("/");
const skip = (bid: Bid) => bid.decision === "No-Go · Không tham gia";

function slots(bid: Bid, out: Result) {
  const valid: Slot[] = [];
  const entries = cells(bid.equipment);
  if (!entries.length) out.missing.push(bid.code + " chưa có lịch máy.");
  for (const { line, fields } of entries) {
    const machine = fields[0].normalize("NFC").toUpperCase();
    const start = date(fields[1] ?? ""),
      end = date(fields[2] ?? "");
    if (!machine || fields.length !== 3 || !start || !end || start > end) {
      out.missing.push(
        bid.code + " dòng " + line + " cần mã máy và khoảng ngày hợp lệ.",
      );
      continue;
    }
    valid.push({ machine, start, end, line });
  }
  return valid;
}

// Calendar days are inclusive. Sample bids are isolated from contractor data.
export function schedule(bid: Bid, all: Bid[]) {
  const out = result();
  if (skip(bid)) {
    out.missing.push("Gói không tham gia, đã bỏ qua lịch máy.");
    return out;
  }
  const own = slots(bid, out);
  if (!own.length) return out;
  const byMachine = new Map<string, Slot[]>();
  for (const slot of own) {
    const list = byMachine.get(slot.machine) ?? [];
    list.push(slot);
    byMachine.set(slot.machine, list);
    out.rows.push(
      slot.machine + " · " + show(slot.start) + " – " + show(slot.end),
    );
  }
  let checked = 0;
  for (const other of all) {
    if (other.id === bid.id || !!other.sample !== !!bid.sample || skip(other))
      continue;
    const others = slots(other, out);
    if (others.length) checked++;
    for (const b of others) {
      for (const a of byMachine.get(b.machine) ?? []) {
        const first = a.start > b.start ? a.start : b.start;
        const last = a.end < b.end ? a.end : b.end;
        if (first <= last)
          out.warnings.push(
            a.machine +
              " trùng " +
              other.code +
              " (" +
              other.name +
              ") ngày " +
              show(first) +
              (first === last ? "" : " – " + show(last)) +
              " · dòng " +
              a.line +
              " và " +
              b.line +
              ".",
          );
      }
    }
  }
  if (!checked) out.missing.push("Chưa có lịch gói khác để đối chiếu.");
  return out;
}

const amount = (x: bigint) => x.toLocaleString("vi-VN") + " đ";
const money = (s: string) => (/^\d{1,18}$/.test(s) ? BigInt(s) : undefined);

export function priceCheck(text?: string) {
  const out = result();
  const input = cells(text);
  if (!input.length) out.missing.push("Chưa nhập bảng giá.");
  let total = 0n,
    computed = 0n;
  const seen = new Set<string>();
  for (const { fields, line } of input) {
    const [code, q = "", unit = "", value = ""] = fields;
    const key = code.normalize("NFC").toUpperCase();
    const at = "Dòng " + line + (code ? " · " + code : "");
    const price = money(unit),
      entered = money(value);
    if (
      !key ||
      fields.length !== 4 ||
      !/^\d{1,15}(,\d{1,6})?$/.test(q) ||
      price === undefined ||
      entered === undefined
    ) {
      out.missing.push(at + " cần đủ bốn cột hợp lệ.");
      continue;
    }
    if (seen.has(key)) {
      out.missing.push(at + " trùng mã, cần kiểm tra.");
      continue;
    }
    seen.add(key);
    const [whole, frac = ""] = q.split(",");
    const product = BigInt(whole + frac) * price;
    const divisor = 10n ** BigInt(frac.length);
    if (product % divisor) {
      out.missing.push(
        at + " phát sinh phần lẻ đồng, kiểm tra quy tắc làm tròn.",
      );
      continue;
    }
    const expected = product / divisor,
      delta = entered - expected;
    computed += expected;
    total += entered;
    out.rows.push(
      at +
        " · " +
        q +
        " × " +
        amount(price) +
        " = " +
        amount(expected) +
        " · đã nhập " +
        amount(entered),
    );
    if (delta !== 0n)
      out.warnings.push(
        at +
          " · tính lại " +
          amount(expected) +
          " · lệch " +
          (delta > 0n ? "+" : "") +
          amount(delta),
      );
  }
  if (!out.missing.length)
    out.rows.push(
      "Tổng đã nhập " + amount(total) + " · tính lại " + amount(computed),
    );
  return out;
}

export function planningReport(b: Bid, all: Bid[]) {
  const lines = (x: Result) => [...x.rows, ...x.warnings, ...x.missing];
  return [
    "4. LỊCH MÁY GIỮA CÁC GÓI",
    ...lines(schedule(b, all)),
    "5. ĐỐI CHIẾU GIÁ TỪNG DÒNG",
    ...lines(priceCheck(b.quotation)),
    "Dữ liệu nhập tay. Kiểm tra lại lịch máy và bảng giá khi thay hồ sơ. Không tính vào điểm năng lực.",
  ];
}
