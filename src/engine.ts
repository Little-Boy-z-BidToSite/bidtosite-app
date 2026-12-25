import type { Bid, Ref, Profile, Std, Issue, Kind } from "./model";
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function lines(b: Bid, kind: Kind) {
  let section = "";
  const refs: Ref[] = [];
  b.docs[kind]?.pages.forEach((p, i) => {
    for (const raw of p.split(/\n/)) {
      const text = raw.trim();
      if (!text) continue;
      if (
        /^(chương|phần|mục)\s+[\divx]+/i.test(text) ||
        (/^\d+(\.\d+)*[.)]\s/.test(text) &&
          !(
            /^20\d\d\)\s/.test(text) &&
            refs.at(-1)?.page === i + 1 &&
            /20\d\d[-–]\s*$/.test(refs.at(-1)?.text ?? "")
          ))
      )
        section = text.slice(0, 125);
      refs.push({ kind, page: i + 1, text, section });
    }
  });
  return refs;
}
export function amount(s: string) {
  const m = s.match(
    /(\d[\d., ]*?)\s*(tỷ|tỉ|triệu|nghìn|t[yỉ]\b|trieu|đồng|vnd|vnđ|đ\b)/i,
  );
  if (!m) return;
  const unit = norm(m[2]);
  const raw = m[1].replace(/\s/g, "");
  // In Vietnamese scaled amounts the comma can mark thousandths:
  // 4,453 tỷ = 4.453.000.000 đồng. Periods group the integer part.
  const scaledDecimal =
    ["ty", "ti", "trieu", "nghin"].includes(unit) &&
    /^(?:\d+|\d{1,3}(?:\.\d{3})+),\d+$/.test(raw);
  const n = Number(
    (scaledDecimal
      ? raw.replaceAll(".", "")
      : raw.replace(/[.,](?=\d{3}(?:[.,]|$))/g, "")
    ).replace(",", "."),
  );
  if (!Number.isFinite(n)) return;
  return n * ({ ty: 1, ti: 1, trieu: 0.001, nghin: 0.000001 }[unit] ?? 1e-9);
}
export const number = (s: string) =>
  s.trim() !== "" && Number(s.replace(",", ".")) >= 0
    ? Number(s.replace(",", "."))
    : undefined;
export type Check = {
  label: string;
  required: string;
  actual: string;
  pass: boolean | null;
  ref: Ref;
  joint: boolean;
};
const fmt = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 9 });
// Some tender tables put the year count, minimum and amount on separate
// lines. Do not take a number from a later row, a heading or another page.
function turnoverClause(req: Ref[], index: number) {
  const first = req[index];
  let clause = first.text;
  if (
    !/^doanh thu (binh quan|trung binh)\b/.test(norm(clause)) ||
    amount(clause) !== undefined
  )
    return clause;
  for (const line of req.slice(index + 1, index + 7)) {
    if (
      line.page !== first.page ||
      line.section !== first.section ||
      /doanh thu|hop dong|kinh nghiem|chung chi|bao dam|bao lanh|tai san|loi nhuan|nguon luc|gia goi thau|vi du/.test(
        norm(line.text),
      ) ||
      /[.;:]\s*$/.test(clause) ||
      clause.length + line.text.length > 350
    )
      break;
    clause += " " + line.text;
    if (amount(clause) !== undefined) {
      const text = norm(clause);
      if (
        /\b(?:toi thieu|khong thap hon)(?: la)? \d/.test(text) &&
        /\b0?3 nam\b/.test(text)
      )
        return clause;
      break;
    }
  }
  return first.text;
}
export function assess(b: Bid, p: Profile) {
  const req = lines(b, "hsmt"),
    checks: Check[] = [];
  const rev = p.revenue.map(number);
  const avg = rev.every((x) => x !== undefined)
    ? (rev[0] + rev[1] + rev[2]) / 3
    : undefined;
  const values = p.contracts
    .split("\n")
    .map(number)
    .filter((x) => x !== undefined);
  const count = (s: string) =>
    s.match(/(\d+)\s*(?:hợp đồng|hđ)/i)?.[1] ??
    s.match(
      /(?:số|số lượng)\s+hợp đồng tương tự\s*[:≥]\s*(?:tối thiểu\s*)?(\d+)/i,
    )?.[1];
  const contract = req.filter((r) =>
    /hop dong tuong tu|hop dong co tinh chat tuong tu/.test(norm(r.text)),
  );
  const threshold = contract
    .map((r) => amount(r.text))
    .find((a) => a !== undefined);
  for (const [index, ref] of req.entries()) {
    const s = ref.text,
      n = norm(s);
    const compare = (
      label: string,
      min: number | undefined,
      actual: number | undefined,
      unit: string,
      joint = false,
    ) => {
      const pass = min == null || actual == null ? null : actual + 1e-10 >= min;
      checks.push({
        label,
        required: min == null ? "Cần kiểm tra" : fmt(min) + unit,
        actual: actual == null ? "Chưa có dữ liệu" : fmt(actual) + unit,
        ref,
        joint,
        pass,
      });
    };
    if (n.includes("doanh thu")) {
      const clause = turnoverClause(req, index);
      const years = norm(clause).match(/(\d+) nam/)?.[1];
      compare(
        "Doanh thu bình quân",
        amount(clause),
        (!years || Number(years) === 3) && /binh quan|trung binh/.test(n)
          ? avg
          : undefined,
        " tỷ",
        true,
      );
    }
    if (contract.includes(ref)) {
      const k = count(s),
        m = amount(s);
      if (k || m === undefined)
        compare(
          "Số hợp đồng tương tự" +
            (threshold != null ? " ≥ " + fmt(threshold) + " tỷ" : ""),
          k ? Number(k) : undefined,
          values.length
            ? values.filter((v) => v >= (threshold ?? 0)).length
            : undefined,
          "",
          true,
        );
      if (m !== undefined)
        compare(
          "Giá trị hợp đồng tương tự",
          m,
          values.length ? Math.max(...values) : undefined,
          " tỷ",
          true,
        );
    }
    if (n.includes("kinh nghiem") && !n.includes("hop dong")) {
      const y = n.match(/(\d+)\s*nam/)?.[1];
      compare(
        "Kinh nghiệm",
        y ? Number(y) : undefined,
        /nhan su|chi huy|ky su|giam sat/.test(n) ? undefined : number(p.years),
        " năm",
      );
    }
    if (n.includes("chung chi")) {
      const cert = s.split(/[:：]/).slice(1).join(":").trim();
      const match = p.certs
        .split("\n")
        .find((c) => norm(c) === norm(cert) && norm(c));
      checks.push({
        ref,
        label: "Chứng chỉ",
        required: cert || s,
        actual: match || "Chưa đối chiếu được",
        joint: false,
        pass: match ? true : cert && p.certs.trim() ? false : null,
      });
    }
  }
  const passed = checks.filter((c) => c.pass).length,
    failed = checks.filter((c) => c.pass === false);
  const result =
    !checks.length ||
    b.docs.hsmt?.pages.some((page) => !page.trim()) ||
    checks.some((c) => c.pass === null)
      ? "Cần kiểm tra"
      : !failed.length
        ? "Đạt"
        : failed.every((c) => c.joint)
          ? "Cần liên danh"
          : "Không đạt";
  return {
    checks,
    result,
    score: checks.length ? Math.round((passed / checks.length) * 100) : null,
    passed,
  };
}
const fields = [
  ["name", "Tên dự án", /(?:tên\s+)?(?:dự án|công trình)\s*[:：–-]\s*(.+)/i],
  [
    "location",
    "Địa điểm",
    /(?:địa điểm|vị trí)(?:\s+(?:xây dựng|thi công|thực hiện|công trình|dự án))*\s*[:：–-]\s*(.+)/i,
  ],
  [
    "grade",
    "Cấp công trình",
    /(?:cấp công trình|công trình cấp)\s*[:：–-]?\s*(đặc biệt|[ivx]+|\d+)/i,
  ],
] as const;
function fieldValue(t: string, re: RegExp) {
  if (
    re === fields[0][2] &&
    /(?:cấp|địa điểm|vị trí|quy mô|loại|chủ đầu tư|giá trị|mô tả|tiến độ|mã)\s+(?:xây dựng\s+)?(?:công trình|dự án)/i.test(
      t,
    )
  )
    return;
  return t.match(re)?.[1]?.split(/[;|]/)[0].trim();
}
export function metadata(b: Bid) {
  const data: Partial<Bid> = {};
  const refs = lines(b, "hsmt");
  for (const [k, , re] of fields) {
    const v = refs.map((r) => fieldValue(r.text, re)).find(Boolean);
    if (v) data[k] = v;
  }
  return data;
}
export function workItems(b: Bid) {
  const items: { name: string; ref: Ref }[] = [];
  for (const ref of [...lines(b, "boq"), ...lines(b, "hsmt")]) {
    let name = ref.text.match(
      /^(?:[-•]\s*)?(?:hạng mục|công tác)(?:\s+\d+)?\s*[:：–-]\s*(.+)/i,
    )?.[1];
    if (!name && ref.kind === "boq") {
      const cells = ref.text
        .split(/[;|\t,]/)
        .map((t) => t.replace(/^["'\s]+|["'\s]+$/g, ""));
      const col = cells.find(
        (c) =>
          norm(c).length >= 4 &&
          /[a-z]/.test(norm(c)) &&
          !/^[a-z]{0,3}\d/i.test(norm(c)),
      );
      if (
        col &&
        !/^(stt|ma hieu|ten |hang muc$|bang |noi dung|danh muc|mo ta|chuong|don vi)/.test(
          norm(col),
        )
      )
        name = col.replace(/^\d+[.)\-]?\s*/, "");
    }
    if (name && !items.some((x) => norm(x.name) === norm(name!)))
      items.push({ name, ref });
  }
  return items;
}
// Conservative veto only. A match here leaves the item for a human to check.
// Use the whole excerpt, since a verbatim substring can omit a withdrawal.
export function needsMethodReview(text: string) {
  const s = norm(text);
  return (
    /\b(?:muc luc|khong thi cong|khong thuc hien|khong ap dung|chua co bien phap|da bo yeu cau|het hieu luc|da thay the bang)\b/.test(
      s,
    ) ||
    /\b(?:da|bi|da bi) (?:huy|thu hoi|bai bo|thay the)\b/.test(s) ||
    /\b(?:bang don gia|bang gia|bang tien luong|bang du toan|chi tinh gia)\b/.test(
      s,
    )
  );
}
export function audit(b: Bid, std: Std[]) {
  const src = lines(b, "bptc"),
    req = lines(b, "hsmt"),
    issues: Issue[] = [];
  const seen = new Set<string>();
  const add = (
    ref: Ref,
    title: string,
    detail: string,
    level: Issue["level"] = "Cao",
    related?: Ref,
  ) => {
    const id = JSON.stringify([ref.kind, ref.page, ref.text, title, detail]);
    if (!seen.has(id)) {
      seen.add(id);
      issues.push({ ref, title, detail, level, id, related });
    }
  };
  const normalized = src.map((r) => norm(r.text));
  const reviewOnly = src.map((r) =>
    needsMethodReview(r.section + " " + r.text),
  );
  const coverage = workItems(b).map((item) => {
    const expected = norm(item.name);
    return {
      ...item,
      match: src.find((r, i) => {
        const txt = normalized[i];
        if (
          reviewOnly[i] ||
          /^(hang muc|danh muc)\b/.test(txt) ||
          !(" " + txt + " ").includes(" " + expected + " ")
        )
          return false;
        const after = src[i + 1];
        return (
          txt.length > expected.length + 22 ||
          !!(
            after &&
            after.page === r.page &&
            after.section === r.section &&
            !reviewOnly[i + 1] &&
            after.text.length > 24
          )
        );
      }),
    };
  });
  if (src.length) {
    for (const [k, label, re] of fields) {
      const expected = b[k];
      if (!expected) continue;
      const related = req.find(
        (r) => norm(fieldValue(r.text, re) || "") === norm(expected),
      );
      for (const ref of src) {
        const value = fieldValue(ref.text, re);
        if (value && norm(value) !== norm(expected))
          add(
            ref,
            label + " không khớp",
            "Hồ sơ ghi “" +
              value +
              "”. Thông tin chuẩn của gói thầu là “" +
              expected +
              "”.",
            "Cao",
            related,
          );
      }
    }
    for (const ref of src)
      for (const m of ref.text.matchAll(
        /TCVN\s*(\d+(?:-\d+)?)\s*[:–-]\s*(\d{4})/gi,
      )) {
        const code = "TCVN " + m[1] + ":" + m[2],
          item = std.find((s) => s.code === code);
        if (!item)
          add(
            ref,
            "Cần xác minh " + code,
            "Chưa có trong danh mục cục bộ. Kiểm tra phiên bản với nguồn chính thức.",
            "Vừa",
          );
        else if (item.replacement)
          add(
            ref,
            code + " đã được thay thế",
            "Đối chiếu " +
              item.replacement +
              " và điều kiện áp dụng trong HSMT.",
            "Vừa",
          );
      }
    for (const { name, ref, match } of coverage)
      if (!match)
        add(
          ref,
          "Chưa tìm thấy biện pháp cho “" + name + "”",
          "Không thấy mô tả tương ứng trong phần văn bản đọc được của BPTC. Kiểm tra tên gọi khác và bản vẽ.",
        );
  }
  const incomplete =
    !b.location.trim() ||
    !b.grade.trim() ||
    !coverage.length ||
    !src.length ||
    Object.values(b.docs).some((d) => d.pages.some((t) => !t.trim()));
  return {
    issues,
    coverage,
    incomplete,
    pending: issues.filter(
      (x) => !["Đã xử lý", "Bỏ qua"].includes(b.reviews[x.id]?.state),
    ),
  };
}
export const status = (b: Bid, a: ReturnType<typeof audit>) =>
  !b.docs.bptc
    ? "Sàng lọc"
    : a.incomplete
      ? "Thiếu dữ liệu"
      : a.pending.length
        ? "Đang rà soát"
        : "Đã rà soát";
