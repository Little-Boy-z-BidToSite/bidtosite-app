import type { Bid } from "./model";

const integer = (s?: string) =>
  s && /^[1-9]\d{0,3}$/.test(s) ? Number(s) : undefined;
const day = 86400000;
const calendar = (s?: string) => {
  if (!s || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(s)) return;
  const d = new Date(s + "T00:00:00Z");
  if (Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === s)
    return d.getTime() / day;
};
const display = (n: number) =>
  new Date(n * day).toISOString().slice(0, 10).split("-").reverse().join("/");

export function guarantee(b: Bid) {
  const start = calendar(b.guaranteeStart),
    end = calendar(b.guaranteeEnd),
    close = calendar(b.date);
  const term = integer(b.guaranteeDays);
  if (
    close === undefined ||
    !term ||
    start === undefined ||
    end === undefined ||
    end < start ||
    close + term - 1 > Date.UTC(9999, 11, 31) / day
  )
    return {
      summary:
        "Kiểm tra hạn nộp, số ngày (1–9999) và hai ngày hiệu lực của thư.",
    };
  const due = close + term - 1;
  // Intersect the two closed intervals, including when the letter is entirely outside.
  const first = Math.min(term, Math.max(0, start - close));
  const last = Math.min(term, Math.max(0, due - end));
  const missing = first + last;
  const rows = [
    "Yêu cầu " + term + " ngày · " + display(close) + " – " + display(due),
    "Thư đã nhập · " + display(start) + " – " + display(end),
  ];
  if (first)
    rows.push(
      "Thiếu đầu kỳ · " + display(close) + " – " + display(close + first - 1),
    );
  if (last)
    rows.push(
      "Thiếu cuối kỳ · " + display(due - last + 1) + " – " + display(due),
    );
  return {
    due: display(due),
    missing,
    rows,
    summary: missing
      ? "Thiếu " + missing + " ngày. Rà lại thư với bên phát hành."
      : "Đủ ngày theo dữ liệu đã nhập.",
  };
}

type Plan = { hours: number; score: number; picked: Bid[] };
const better = (a: Plan, b: Plan) =>
  a.score > b.score ||
  (a.score === b.score &&
    (a.picked.length > b.picked.length ||
      (a.picked.length === b.picked.length && a.hours < b.hours)));

// Each candidate is indivisible. Descending capacities prevent a bid from being picked twice.
export function allocate(all: Bid[], sample: boolean, raw?: string) {
  const capacity = integer(raw);
  const skipped: string[] = [],
    candidates: { b: Bid; hours: number; score: number }[] = [];
  for (const b of all) {
    if (!!b.sample !== sample || b.decision === "No-Go · Không tham gia")
      continue;
    if (!b.reviewHours && !b.priority) continue;
    const hours = integer(b.reviewHours),
      score = integer(b.priority);
    if (!hours || hours > 500 || !score || score > 100) {
      skipped.push(b.code);
      continue;
    }
    candidates.push({ b, hours, score });
  }
  if (!capacity || capacity > 500 || !candidates.length)
    return {
      skipped,
      summary: "Nhập quỹ giờ (1–500) và ít nhất một gói có đủ giờ và điểm.",
    };
  candidates.sort(
    (x, y) =>
      x.b.code.localeCompare(y.b.code, "vi") || x.b.id.localeCompare(y.b.id),
  );
  const dp: Plan[] = Array.from({ length: capacity + 1 }, () => ({
    hours: 0,
    score: 0,
    picked: [],
  }));
  for (const { b, hours, score } of candidates) {
    for (let c = capacity; c >= hours; c--) {
      const prev = dp[c - hours];
      if (prev.score + score < dp[c].score) continue;
      const next = {
        hours: prev.hours + hours,
        score: prev.score + score,
        picked: [...prev.picked, b],
      };
      if (better(next, dp[c])) dp[c] = next;
    }
  }
  const plan = dp[capacity];
  const selected = new Set(plan.picked.map((b) => b.id));
  const summary = plan.picked.length
    ? "Đề xuất " +
      plan.picked.map((b) => b.code).join(" + ") +
      " · " +
      plan.hours +
      "/" +
      capacity +
      " giờ · " +
      plan.score +
      " điểm"
    : "Không gói nào vừa quỹ " + capacity + " giờ.";
  const rows = candidates.map(
    ({ b, hours, score }) =>
      (selected.has(b.id) ? "Chọn " : "Để sau ") +
      b.code +
      " · " +
      b.name +
      " · " +
      hours +
      " giờ · " +
      score +
      " điểm",
  );
  return { plan, rows, skipped, summary };
}

export function preparationReport(b: Bid, all: Bid[], capacity?: string) {
  const g = guarantee(b),
    p = allocate(all, !!b.sample, capacity);
  return [
    "6. KỲ HẠN BẢO LÃNH",
    g.summary,
    ...(g.rows ?? []),
    "Tính ngày nộp là ngày đầu. Xác minh giờ, điều khoản và bản gốc.",
    "7. PHÂN BỔ GIỜ RÀ HỒ SƠ",
    p.summary,
    ...(p.rows ?? []),
    ...(p.skipped.length
      ? ["Chưa tính do thiếu hoặc sai dữ liệu: " + p.skipped.join(", ")]
      : []),
    "Chỉ xét các gói có giờ và điểm hợp lệ trong cùng đợt, trừ No-Go. Đây là đề xuất, không tự thay đổi quyết định.",
  ];
}
