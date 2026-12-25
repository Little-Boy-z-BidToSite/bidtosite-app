import { useState } from "react";
import { ScanText } from "lucide-react";
import { rank } from "./evidence";
import { lines, needsMethodReview, norm } from "./engine";
import type { Ref, Bid } from "./model";

export function validateAnswer(
  answer: unknown,
  candidates: string[],
  sections: string[] = [],
) {
  const v = answer as { index: number; quote: string };
  if (
    !v ||
    !Number.isInteger(v.index) ||
    typeof v.quote !== "string" ||
    v.quote.trim().length < 10 ||
    !candidates[v.index]?.includes(v.quote) ||
    needsMethodReview((sections[v.index] ?? "") + " " + candidates[v.index])
  )
    return null;
  return v;
}
export function withDirective(matches: ReturnType<typeof rank>, ref?: Ref) {
  if (!ref || !matches.length || ref.text.length > 650) return matches;
  const methods = matches.filter(
    (m) => m.ref.page !== ref.page || m.ref.text !== ref.text,
  );
  return [...methods.slice(0, 2), { ref, text: ref.text, score: 0 }];
}

// A notice is context, never a substitute for a method. Only resolve a
// complete, recognized sentence here. A selected notice is always last.
export function revisionPolicy(
  texts: string[],
  pinned: boolean,
  sections: string[] = [],
) {
  const methods = pinned ? texts.slice(0, -1) : texts;
  const versions = methods.map((t) =>
    [...norm(t).matchAll(/\bban (\d+)\b/g)].map((m) => m[1]),
  );
  if (!pinned)
    return versions.some((v) => v.length)
      ? ({ kind: "manual" } as const)
      : ({ kind: "ask" } as const);
  const note = norm(texts.at(-1) ?? "");
  if (
    !methods.length ||
    versions.some((v) => v.length !== 1) ||
    needsMethodReview(note) ||
    new Set(versions.flat()).size !== methods.length
  )
    return { kind: "manual" } as const;
  const match =
    note.match(
      /^(?:thong bao chon ban|chon ban|thi cong theo ban|ho so thi cong can cu vao lan phat hanh) (\d+)(?: cho cong tac nay)?$/,
    ) ?? note.match(/^ban \d+ chi dung de doi chieu thi cong theo ban (\d+)$/);
  if (match) {
    const index = versions.findIndex(([v]) => v === match[1]);
    if (
      index < 0 ||
      needsMethodReview((sections[index] ?? "") + " " + methods[index]) ||
      note.startsWith("ban " + match[1] + " chi dung")
    )
      return { kind: "manual" } as const;
    return { kind: "local", index } as const;
  }
  // Do not infer applicability from an uncovered negation or multiple numbers.
  const ids = note.match(/\b\d+\b/g) ?? [];
  const possible = versions.findIndex(([v]) => v === ids[0]);
  if (
    ids.length !== 1 ||
    possible < 0 ||
    !/\b(ap dung|chap thuan|hien hanh|thi cong theo|phe duyet|co hieu luc)\b/.test(
      note,
    ) ||
    /\b(khong|huy|chua|dung lai|loai bo|thu hoi|tam dung|het|cu|cam|thay the|tham khao|ngoai tru|xem xet|du kien|de xuat|cho|neu|du thao|khi|trinh duyet|tam thoi|xin phe duyet)\b/.test(
      note,
    )
  )
    return { kind: "manual" } as const;
  return { kind: "ask", possible } as const;
}

export function checkedSuggestion(
  raw: unknown,
  texts: string[],
  pinned: boolean,
  sections: string[] = [],
) {
  const policy = revisionPolicy(texts, pinned, sections);
  if (policy.kind !== "ask") return null;
  const v = validateAnswer(raw, texts, sections);
  if (
    !v ||
    (pinned &&
      (v.index !== policy.possible ||
        (raw as { support?: string }).support !== texts.at(-1)))
  )
    return null;
  return v;
}

export function Assistant({
  bid,
  items,
  show,
}: {
  bid: Bid;
  items: { name: string }[];
  show: (r: Ref) => void;
}) {
  const [item, select] = useState(""),
    [msg, notify] = useState(""),
    [busy, working] = useState(false);
  const [pin, setPin] = useState<Ref>();
  const matches = item ? rank(bid, item) : [];
  const refs = matches.length
    ? lines(bid, "bptc").filter((r) => r.text.length <= 650)
    : [];
  const selected = refs.findIndex(
    (r) =>
      r.page === pin?.page && r.text === pin.text && r.section === pin.section,
  );
  const choices = withDirective(matches, refs[selected]);
  const candidates = choices.map((c) => c.text);
  const sections = choices.map((c) => c.ref.section);
  const pinned = selected >= 0;
  const policy = revisionPolicy(candidates, pinned, sections);
  async function check() {
    if (policy.kind !== "ask") return;
    if (
      !confirm(
        "Gửi tên hạng mục và các đoạn hiển thị đến SmartBot qua máy chủ đã cấu hình? Chỉ tiếp tục nếu đã được phép chia sẻ và đã loại thông tin nhạy cảm.",
      )
    )
      return;
    working(true);
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item, candidates, pinned }),
      });
      if (!response.ok) throw Error();
      const answer = checkedSuggestion(
        await response.json(),
        candidates,
        pinned,
        sections,
      );
      notify(
        answer
          ? "SmartBot gợi ý đoạn " +
              (answer.index + 1) +
              " — “" +
              answer.quote +
              "”"
          : "Chưa có bằng chứng kiểm chứng được. Cần duyệt tay.",
      );
    } catch {
      notify(
        "SmartBot chưa cấu hình hoặc không phản hồi. Có thể tiếp tục kiểm tra cục bộ.",
      );
    } finally {
      working(false);
    }
  }
  if (!items.length) return null;
  return (
    <section className="card pad stack evidence" aria-busy={busy}>
      <h3>Tìm đoạn liên quan</h3>
      <small>
        Tìm theo từ khóa và tên gọi khác. Mô hình cục bộ ưu tiên đoạn mô tả cách
        thi công.
      </small>
      <select
        className="btn"
        value={item}
        disabled={busy}
        onChange={(e) => {
          select(e.target.value);
          setPin(undefined);
          notify("");
        }}
      >
        <option value="">Chọn hạng mục</option>
        {items.map((i) => (
          <option key={i.name}>{i.name}</option>
        ))}
      </select>
      {matches.length > 0 && (
        <label className="stack">
          Chỉ dẫn phiên bản trong biện pháp (tùy chọn, tối đa 650 ký tự). Khi
          chọn, giữ tối đa hai đoạn thi công.
          <select
            className="btn"
            style={{ maxWidth: "100%", minWidth: 0, width: "100%" }}
            value={selected}
            disabled={busy}
            onChange={(e) => {
              setPin(refs[Number(e.target.value)]);
              notify("");
            }}
          >
            <option value={-1}>Không kèm chỉ dẫn</option>
            {refs.map((r, i) => (
              <option value={i} key={i}>
                Trang {r.page} · {r.text.slice(0, 120)}
              </option>
            ))}
          </select>
        </label>
      )}
      {choices.map((c, i) => (
        <button className="snippet" key={i} onClick={() => show(c.ref)}>
          {i + 1}. {c.ref === refs[selected] && "Chỉ dẫn · "} {c.text}
        </button>
      ))}
      {item && !choices.length && (
        <small>
          Chưa thấy đoạn liên quan. Kiểm tra thủ công trong Tài liệu.
        </small>
      )}
      {choices.length > 0 && policy.kind === "local" && (
        <small>
          Đối chiếu trên máy trỏ tới đoạn {policy.index + 1}. Mở nguồn để xác
          nhận thao tác. Chưa gửi dữ liệu.
        </small>
      )}
      {choices.length > 0 && policy.kind === "manual" && (
        <small>
          Chưa xác định được bản áp dụng. Kiểm tra chỉ dẫn và bản gốc trên máy.
        </small>
      )}
      {choices.length > 0 && policy.kind === "ask" && (
        <button
          disabled={busy || (selected >= 0 && choices.length < 2)}
          className="btn"
          onClick={check}
        >
          <ScanText />
          {busy ? "Đang kiểm tra…" : "Hỏi VNPT SmartBot"}
        </button>
      )}
      {busy && <progress aria-label="Đang xử lý tài liệu" />}
      {msg && <small role="status">{msg}</small>}
    </section>
  );
}
