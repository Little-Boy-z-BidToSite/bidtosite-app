import type { Doc, Bid, Ref } from "./model";
import { labels } from "./model";
import { planningReport } from "./planning";
import { siteReport } from "./site";
import { preparationReport } from "./preparation";
import type { assess, audit } from "./engine";
import { unzipSync, strFromU8 } from "fflate";
export async function readDoc(
  file: File,
  progress: (s: string) => void,
): Promise<Doc> {
  const name = file.name,
    ext = name.split(".").pop()?.toLowerCase();
  if (file.size > 50 * 1024 * 1024)
    throw Error("Vui lòng chọn tệp dưới 50 MB.");
  let unit: Doc["unit"] = "Trang",
    pages: string[] = [];
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const doc = await pdf.getDocument({ data: bytes, isEvalSupported: false })
      .promise;
    try {
      for (let i = 1; i <= doc.numPages; i++) {
        progress("Đọc trang " + i + " / " + doc.numPages);
        const page = await doc.getPage(i),
          text = await page.getTextContent();
        let y = 0,
          right = 0,
          out = "";
        for (const t of text.items)
          if ("str" in t) {
            if (out && !out.endsWith("\n")) {
              // PDF.js can split a word at every accented glyph. Preserve
              // explicit spaces and separate runs only across a visible gap.
              if (Math.abs(t.transform[5] - y) > 4) out += "\n";
              else if (
                t.str &&
                !/\s$/.test(out) &&
                !/^\s/.test(t.str) &&
                t.transform[4] - right > Math.max(0.8, t.height * 0.12)
              )
                out += " ";
            }
            out += t.str + (t.hasEOL ? "\n" : "");
            y = t.transform[5];
            right = t.transform[4] + t.width;
          }
        pages.push(out.trim());
        page.cleanup();
      }
    } finally {
      await doc.destroy();
    }
  } else if (ext === "docx") {
    unit = "Phần";
    const path = "word/document.xml";
    const xml = unzipSync(bytes, {
      filter: (f) => f.name === path && f.originalSize < 60e6,
    })[path];
    if (!xml) throw Error("Không đọc được nội dung Word.");
    const dom = new DOMParser().parseFromString(
      strFromU8(xml),
      "application/xml",
    );
    let text = "";
    for (const el of dom.getElementsByTagName("*")) {
      switch (el.localName) {
        case "t":
          text += el.textContent;
          break;
        case "p":
          text += "\n";
          break;
        case "tab":
          text += "\t";
          break;
        case "br":
          text += el.getAttribute("w:type") === "page" ? "\f" : "\n";
          break;
        case "lastRenderedPageBreak":
          text += "\f";
      }
    }
    pages = text.split(/\f+/).map((x) => x.trim());
  } else if (ext === "txt" || ext === "csv") {
    pages = new TextDecoder().decode(bytes).split("\f");
    if (pages.length === 1) unit = "Phần";
  } else throw Error("Chỉ hỗ trợ PDF, DOCX, TXT hoặc CSV.");
  if (!pages.some((p) => p.trim()))
    throw Error("Không có lớp văn bản. Hãy dùng bản đã OCR hoặc dán nội dung.");
  return { name, pages: pages.map((p) => p.normalize("NFC")), unit };
}
export function cite(b: Bid, r: Ref) {
  const d = b.docs[r.kind]!;
  return r.kind.toUpperCase() + " · " + d.unit + " " + r.page;
}
export function save(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function report(
  b: Bid,
  c: ReturnType<typeof assess>,
  a: ReturnType<typeof audit>,
  company: string,
  allBids?: Bid[],
  capacity?: string,
) {
  const source = (r: Ref) =>
    cite(b, r) +
    (r.section && r.section !== r.text ? " · " + r.section : "") +
    " — " +
    r.text;
  const out = [
    "BidToSite   /   BÁO CÁO RÀ SOÁT   /   " +
      new Date().toLocaleString("vi-VN"),
    b.name,
    b.code + " · " + b.location + " · Cấp " + b.grade,
    "Đơn vị: " + (company || "Chưa khai báo"),
    b.sample ? "HỒ SƠ GIẢ LẬP" : "",
    ...Object.entries(labels).map(
      ([k, label]) =>
        label + ": " + (b.docs[k as Ref["kind"]]?.name || "Chưa tải lên"),
    ),
    "",
    "1. NĂNG LỰC — " +
      c.result +
      " (" +
      (c.score ?? "—") +
      "% tổng tiêu chí nhận diện)",
    "Quyết định: " + (b.decision || "Chưa quyết định"),
    ...c.checks.map((x) =>
      [
        x.label +
          " — " +
          (x.pass === null
            ? "Cần kiểm tra"
            : x.pass
              ? "Đạt"
              : x.joint
                ? "Cần liên danh"
                : "Không đạt"),
        "Yêu cầu: " + x.required + " / Thực tế: " + x.actual,
        source(x.ref),
      ].join("\n"),
    ),
    "",
    "2. BIỆN PHÁP THI CÔNG — " +
      (b.docs.bptc ? a.pending.length + " cảnh báo mở" : "Chưa kiểm tra"),
    a.incomplete
      ? "Phạm vi chưa đầy đủ. Kiểm tra dữ liệu dự án, BOQ và các trang chưa đọc được."
      : "",
    ...a.issues.map((x, i) =>
      [
        i + 1 + ". " + x.title + " (" + x.level + ")",
        x.detail,
        source(x.ref),
        x.related ? source(x.related) : "",
        b.reviews[x.id]
          ? [
              b.reviews[x.id].state,
              b.reviews[x.id].note,
              b.reviews[x.id].at,
            ].join(" · ")
          : "Chờ duyệt",
      ].join("\n"),
    ),
    "",
    "3. PHẠM VI BOQ",
    ...a.coverage.map(
      (x) => x.name + " — " + (x.match ? source(x.match) : "Chưa thấy mô tả"),
    ),
    ...Object.values(b.docs)
      .filter((d) => d.pages.some((p) => !p.trim()))
      .map((d) => d.name + " có phần trống hoặc thiếu văn bản."),
    "",
    ...siteReport(b.site),
    ...(allBids
      ? [
          "NỘI BỘ · CÓ DỮ LIỆU LIÊN GÓI",
          ...planningReport(b, allBids),
          ...preparationReport(b, allBids, capacity),
        ]
      : ["Phạm vi một gói. Đã bỏ phụ lục kế hoạch và phân bổ nguồn lực."]),
    "Chỉ sàng lọc phần văn bản đọc được. Xác minh điều kiện liên danh, tiêu chuẩn và hồ sơ gốc trước khi quyết định.",
  ];
  save(
    "BidToSite-" + b.code + (allBids ? "-noi-bo-lien-goi" : "") + ".txt",
    out.join("\n"),
  );
}
