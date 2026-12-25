import { useState } from "react";
import { ScanText } from "lucide-react";
import { rank } from "./evidence";
import { lines, needsMethodReview } from "./engine";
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
  async function check() {
    if (
      !confirm(
        "Gửi tên hạng mục và các đoạn hiển thị đến SmartBot qua máy chủ đã cấu hình? Chỉ tiếp tục nếu đã được phép chia sẻ và đã loại thông tin nhạy cảm.",
      )
    )
      return;
    working(true);
    try {
      const candidates = choices.map((c) => c.text);
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item, candidates }),
      });
      if (!response.ok) throw Error();
      const answer = validateAnswer(
        await response.json(),
        candidates,
        choices.map((c) => c.ref.section),
      );
      notify(
        answer && choices[answer.index].ref !== refs[selected]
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
    <section className="card pad stack">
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
      {choices.length > 0 && (
        <button
          disabled={busy || (selected >= 0 && choices.length < 2)}
          className="btn"
          onClick={check}
        >
          <ScanText />
          {busy ? "Đang kiểm tra…" : "Hỏi VNPT SmartBot"}
        </button>
      )}
      {msg && <small>{msg}</small>}
    </section>
  );
}
