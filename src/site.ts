import type { Doc } from "./model";
type Stamp = { by: string; at: string; result: string };
export const emptySite = {
  source: "",
  page: "",
  clause: "",
  location: "",
  note: "",
  evidence: "",
  access: "",
  depot: "",
  verified: false,
  leg: "",
  quoteLeg: "",
  version: "",
  current: "",
  quote: "",
  scope: "",
  checked: false,
  tons: "",
  rate: "",
  unit: "đ/tấn",
  bid: "",
  base: "",
  permit: "",
  hours: "",
  limit: "",
  nights: "",
  hoursChecked: false,
};
export type Site = typeof emptySite & {
  photo?: Blob;
  vt?: Stamp;
  tc?: Stamp;
  history?: string[];
};
export const demoSite: Site = {
  ...emptySite,
  source: "Tình huống mô phỏng",
  page: "4",
  clause: "Nhà thầu chịu chi phí trung chuyển vật tư vào công trình.",
  location: "Cổng Đông",
  note: "Xe 15 tấn không qua được cổng, đã xác minh điểm chuyển.",
  evidence: "BB-02",
  access: "transfer",
  depot: "Bãi B",
  verified: true,
  leg: "Đá B–Đông",
  quoteLeg: "Đá B–Đông",
  version: "BG-01",
  current: "BG-01",
  quote: "Chưa bao gồm phí trung chuyển",
  scope: "excluded",
  checked: true,
  tons: "800",
  rate: "75000",
  bid: "5000000000",
  base: "4750000000",
  permit: "PA-03 • ca đêm",
  hours: "30",
  limit: "3",
  nights: "8",
  hoursChecked: true,
};
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const norm = (s: string) =>
  flat(s)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d");
const has = (...ss: string[]) => ss.every((s) => s.trim().length > 0);
export function clauses(doc?: Doc) {
  return (
    doc?.pages.flatMap((p, i) =>
      flat(p)
        .split(/(?<=[.!?;])\s+/)
        .filter((c) => /trung chuyen|sang tai/.test(norm(c)))
        .map((clause) => ({ source: doc.name, page: String(i + 1), clause })),
    ) ?? []
  );
}
export function payer(raw: string) {
  const t = norm(raw);
  if (
    !/trung chuyen|sang tai/.test(t) ||
    !/\b(chiu|thanh toan)\b.*\b(phi|tien)\b/.test(t) ||
    /khong|chua|tru khi|ngoai tru|mien|chuyen giao|co the|[?]|hoac|neu duoc/.test(
      t,
    )
  )
    return "";
  const parties = t.match(
    /\b(nha thau|chu dau tu|ben moi thau|nha cung cap|ben mua|ben ban)\b/g,
  );
  if (
    parties?.length !== 1 ||
    t.indexOf(parties[0]) > t.search(/\b(chiu|thanh toan)\b/)
  )
    return "";
  return parties[0] === "nha thau"
    ? "Nhà thầu"
    : parties[0] === "chu dau tu"
      ? "Chủ đầu tư"
      : "";
}
export function scopeOf(raw: string) {
  const t = norm(raw).replace(/[.!]$/, "");
  const m = t.match(
    /^(?:(?:don gia|bao gia) )?(chua bao gom|khong bao gom|loai tru|da bao gom|bao gom) (?:chi phi|phi) (?:trung chuyen|sang tai)$/,
  );
  return !m ? "" : /^(chua|khong|loai)/.test(m[1]) ? "excluded" : "included";
}
const count = (s: string, zero = false) => {
  const n = Number(s);
  return /^(0|[1-9]\d*)$/.test(s) &&
    Number.isSafeInteger(n) &&
    n >= (zero ? 0 : 1)
    ? n
    : null;
};
const money = (n: number) => n.toLocaleString("vi-VN") + " đ";
export function inspect(s: Site) {
  const actor = payer(s.clause),
    anchored = has(s.source) && !!count(s.page);
  const question =
    (anchored ? s.source + " · " + s.page + " — " : "") +
    (actor && anchored
      ? actor === "Nhà thầu"
        ? "Nhà thầu chịu phí. Xe có giao thẳng vào công trình được không?"
        : "Chủ đầu tư chịu phí. Xe có vào thẳng được và ai xác nhận phần chủ đầu tư thanh toán?"
      : "Cần xác minh bên chịu phí và vị trí điều khoản.") +
    (s.access === "transfer" ? " Sang tải tại đâu?" : "");
  const tons = count(s.tons),
    rate = count(s.rate),
    bid = count(s.bid),
    base = count(s.base, true);
  let reason = "",
    fee: number | null = null;
  if (!actor || !anchored) reason = "Xác minh điều khoản và bên chịu phí";
  else if (
    !s.verified ||
    !has(s.location, s.note, s.evidence, s.leg) ||
    !["direct", "transfer"].includes(s.access)
  )
    reason = "Cần xác minh hiện trường và chặng giao";
  else if (s.access === "transfer" && !has(s.depot))
    reason = "Thiếu điểm sang tải";
  else if (
    !s.checked ||
    !has(s.current) ||
    s.current.trim() !== s.version.trim() ||
    flat(s.leg) !== flat(s.quoteLeg) ||
    s.unit !== "đ/tấn"
  )
    reason = "Kiểm tra phiên bản, chặng, đơn vị và xác nhận giá";
  else if (!scopeOf(s.quote) || scopeOf(s.quote) !== s.scope)
    reason = "Phạm vi giá chưa rõ hoặc mâu thuẫn";
  else if (
    s.access === "direct" ||
    actor === "Chủ đầu tư" ||
    s.scope === "included"
  ) {
    fee = 0;
    reason =
      s.access === "direct"
        ? "Giao thẳng"
        : actor === "Chủ đầu tư"
          ? "Chủ đầu tư chịu phí"
          : "Đã nằm trong giá";
  } else if (tons && rate && Number.isSafeInteger(tons * rate)) {
    fee = tons * rate;
    reason = tons + " tấn × " + money(rate) + "/tấn";
  } else reason = "Kiểm tra khối lượng và đơn giá nguyên dương";
  const profit =
    bid && base !== null && fee !== null && Number.isSafeInteger(base + fee)
      ? bid - base - fee
      : null;
  const margin =
    profit !== null && bid
      ? ((100 * profit) / bid).toLocaleString("vi-VN", {
          maximumFractionDigits: 2,
        }) + "%"
      : null;
  const hours = count(s.hours),
    limit = count(s.limit),
    nights = count(s.nights, true);
  const need =
    s.hoursChecked &&
    has(s.permit) &&
    hours &&
    limit &&
    limit <= 24 &&
    nights !== null
      ? Math.ceil(hours / limit)
      : null;
  const gap = need === null ? null : Math.max(0, need - nights!);
  const vt = fee === null ? "Chờ xác minh" : money(fee);
  const tc =
    gap === null ? "Chờ xác minh" : gap ? "Thiếu " + gap + " đêm" : "Đủ đêm";
  return {
    actor,
    question,
    reason,
    fee,
    profit,
    margin,
    need,
    gap,
    vt,
    tc,
    detail:
      profit === null
        ? "Chưa tính biên lãi"
        : "Lãi " + money(profit) + " · Biên " + margin,
    work:
      need === null
        ? "Cần căn cứ và giờ nguyên hợp lệ"
        : hours +
          " giờ ÷ " +
          limit +
          " giờ/đêm · Cần " +
          need +
          " / có " +
          nights +
          " đêm",
  };
}
const workKeys = ["permit", "hours", "limit", "nights"];
export function change(s: Site, patch: Partial<typeof emptySite>): Site {
  const keys = (Object.keys(patch) as (keyof typeof emptySite)[]).filter(
    (k) => patch[k] !== s[k],
  );
  const next = { ...s, ...patch };
  if (patch.access && patch.access !== "transfer") next.depot = "";
  if (keys.some((k) => workKeys.includes(k))) next.hoursChecked = false;
  if (
    keys.some((k) =>
      [
        "source",
        "page",
        "clause",
        "location",
        "note",
        "evidence",
        "access",
        "depot",
        "leg",
      ].includes(k),
    )
  )
    next.verified = false;
  if (
    keys.some((k) =>
      [
        "leg",
        "quoteLeg",
        "version",
        "current",
        "quote",
        "scope",
        "tons",
        "unit",
        "rate",
        "source",
        "clause",
        "page",
      ].includes(k),
    )
  )
    next.checked = false;
  for (const row of ["vt", "tc"] as const) {
    if (
      !keys.some(
        (k) =>
          (workKeys.includes(k) || k === "hoursChecked") === (row === "tc"),
      )
    )
      continue;
    const stamp = s[row];
    if (stamp)
      next.history = [
        (row === "vt" ? "VT-07" : "TC-03") +
          " mở lại • " +
          stamp.result +
          " • " +
          stamp.by +
          " • " +
          stamp.at,
        ...(next.history ?? []),
      ].slice(0, 10);
    delete next[row];
  }
  return next;
}
export function sign(s: Site, row: "vt" | "tc", by: string): Site {
  const r = inspect(s);
  if (!has(by) || (row === "vt" ? r.fee : r.gap) === null) return s;
  return {
    ...s,
    [row]: { by: by.trim(), at: new Date().toISOString(), result: r[row] },
  };
}
export function siteReport(s?: Site) {
  if (!s) return [];
  const r = inspect(s);
  const signed = (a?: Stamp) =>
    a ? "Đã rà • " + a.by + " • " + a.at : "Chưa xác nhận kết quả";
  return [
    "",
    "KHẢO SÁT • Kết quả để rà soát trước khi chốt giá",
    s.clause,
    r.question,
    ...(s.photo ? ["Có ảnh đối chiếu lưu riêng trên máy."] : []),
    [s.location, s.note, s.evidence, s.depot, s.leg].join(" | "),
    [s.current, s.version, s.quoteLeg, s.quote].join(" | "),
    "VT-07 • " +
      r.vt +
      " • " +
      r.reason +
      " • " +
      r.detail +
      " • " +
      signed(s.vt),
    "TC-03 • " +
      r.tc +
      " • " +
      r.work +
      " • " +
      s.permit +
      " • " +
      signed(s.tc),
    ...(s.history ?? []),
  ];
}
