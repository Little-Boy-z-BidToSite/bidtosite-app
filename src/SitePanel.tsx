import { useEffect, useMemo, useState } from "react";
import type { Bid } from "./model";
import {
  emptySite,
  demoSite,
  inspect,
  clauses,
  sign,
  change,
  scopeOf,
  type Site,
} from "./site";
import "./site.css";
function SitePhoto({
  photo,
  save,
}: {
  photo?: Blob;
  save: (blob?: Blob) => void;
}) {
  const [candidate, choose] = useState<Blob>();
  const [message, warn] = useState("");
  const [preview, setPreview] = useState("");
  const [ready, allow] = useState(false);
  const file = candidate ?? photo;
  useEffect(() => {
    allow(false);
    const url = file ? URL.createObjectURL(file) : "";
    setPreview(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);
  return (
    <div className="sc-photo">
      <label>
        Ảnh khảo sát tùy chọn (JPEG, PNG hoặc WebP, tối đa 5 MB)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            choose(undefined);
            allow(false);
            if (
              !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
              !f.size ||
              f.size > 5000000
            ) {
              warn("Kiểm tra định dạng và dung lượng ảnh.");
              return;
            }
            warn("");
            choose(f.slice(0, f.size, f.type));
          }}
        />
      </label>
      <p>
        Chỉ dùng ảnh được phép lưu, đã bỏ thông tin nhạy cảm và dữ liệu vị trí.
        Ảnh nằm trên máy và không đi kèm báo cáo.
      </p>
      {message && <p role="alert">{message}</p>}
      {preview && (
        <img
          key={preview}
          alt={candidate ? "Ảnh chờ lưu" : "Ảnh tại vị trí khảo sát"}
          src={preview}
          onLoad={() => allow(true)}
          onError={() => {
            warn("Không đọc được ảnh.");
            choose(undefined);
          }}
        />
      )}
      {candidate ? (
        <>
          <button
            className="btn"
            disabled={!ready}
            onClick={() => {
              save(candidate);
              choose(undefined);
            }}
          >
            Lưu ảnh và rà lại VT-07
          </button>
          <button className="btn" onClick={() => choose(undefined)}>
            Hủy chọn
          </button>
        </>
      ) : (
        photo && (
          <button
            className="btn"
            onClick={() => {
              if (confirm("Xóa ảnh lưu tại gói này và mở lại VT-07?")) save();
            }}
          >
            Xóa ảnh
          </button>
        )
      )}
    </div>
  );
}
export function SitePanel({
  bid,
  update,
}: {
  bid: Bid;
  update: (b: Bid, note?: string) => void;
}) {
  const s: Site = bid.site ?? emptySite,
    r = inspect(s);
  const [name, setName] = useState("");
  const options = useMemo(() => clauses(bid.docs.hsmt), [bid.docs.hsmt]);
  const save = (site: Site, note?: string) => update({ ...bid, site }, note);
  const patch = (values: Partial<typeof emptySite>) =>
    save(
      change(s, values),
      values.checked ? "Đã lưu đối chiếu báo giá" : undefined,
    );
  const field = (
    key: keyof typeof emptySite,
    label: string,
    choices?: Record<string, string>,
  ) => {
    const v = s[key];
    return typeof v === "boolean" ? (
      <label className="sc-check">
        <input
          type="checkbox"
          checked={v}
          onChange={(e) => patch({ [key]: e.target.checked })}
        />
        {label}
      </label>
    ) : (
      <label>
        {label}
        {choices ? (
          <select value={v} onChange={(e) => patch({ [key]: e.target.value })}>
            <option value="">Chưa rõ</option>
            {Object.entries(choices).map(([k, text]) => (
              <option key={k} value={k}>
                {text}
              </option>
            ))}
          </select>
        ) : key === "clause" ? (
          <textarea
            value={v}
            rows={3}
            onChange={(e) => patch({ clause: e.target.value })}
          />
        ) : (
          <input value={v} onChange={(e) => patch({ [key]: e.target.value })} />
        )}
      </label>
    );
  };
  function approve(row: "vt" | "tc") {
    const stamp = s[row];
    return stamp ? (
      <small title={stamp.at}>Đã rà · {stamp.by}</small>
    ) : (
      <button
        className="btn"
        disabled={!name.trim() || (row === "vt" ? r.fee : r.gap) === null}
        onClick={() => save(sign(s, row, name))}
      >
        Xác nhận {row === "vt" ? "VT-07" : "TC-03"}
      </button>
    );
  }
  return (
    <section className="site stack">
      <div className="row">
        <h2>Khảo sát trước khi chốt giá</h2>
        {bid.sample && (
          <button
            className="primary"
            onClick={() => {
              if (!bid.site || confirm("Thay số liệu khảo sát của gói mẫu?"))
                save(demoSite);
            }}
          >
            Nạp ví dụ VT-07
          </button>
        )}
      </div>
      <div className="sc-summary">
        <div className="sc-prompt">
          <b>
            {bid.sample ? "VÍ DỤ MÔ PHỎNG" : "ĐIỀU KHOẢN"} · CÂU HỎI TỪ QUY TẮC
          </b>
          <h3>{r.question}</h3>
        </div>
        <article>
          <b>VT-07 · Phụ phí trung chuyển</b>
          <strong>{r.vt}</strong>
          <p>{r.reason}</p>
          <p>{r.detail}</p>
          <button
            className="link"
            onClick={() => document.getElementById("site-quote")?.focus()}
          >
            Kiểm tra báo giá ↓
          </button>
          {approve("vt")}
        </article>
        <article>
          <b>TC-03 · Thời lượng thi công</b>
          <strong>{r.tc}</strong>
          <p>{r.work}</p>
          <p>{s.permit || "Chưa có phương án"}</p>
          <button
            className="link"
            onClick={() => document.getElementById("site-shifts")?.focus()}
          >
            Kiểm tra số ca ↓
          </button>
          {approve("tc")}
        </article>
      </div>
      <div className="card pad">
        <label>
          Người rà kết quả (tên hoặc mã)
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <p>
          Ghi nhận nội bộ trên máy này. Xác nhận đã rà cảnh báo không đồng nghĩa
          với duyệt nộp thầu. Báo cáo có cả ghi chú khảo sát.
        </p>
        {s.history?.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <div className="card pad">
        <h3>1 · Điều khoản và biên bản hiện trường</h3>
        {options.length ? (
          <label>
            Gợi ý từ hồ sơ mời thầu
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) patch(options[+e.target.value]);
              }}
            >
              <option value="">
                Chọn câu có “trung chuyển” hoặc “sang tải”
              </option>
              {options.map((c, i) => (
                <option key={i} value={i}>
                  {c.page} · {c.clause.slice(0, 125)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            Chưa tìm thấy câu về trung chuyển trong văn bản. Có thể nhập tay kèm
            nguồn để kiểm tra.
          </p>
        )}
        <div className="sc-grid">
          {field("source", "Tệp nguồn")}
          {field("page", "Trang hoặc phần số")}
        </div>
        {field("clause", "Điều khoản gốc")}
        <div className="sc-grid">
          {field("location", "Vị trí khảo sát")}
          {field("evidence", "Mã biên bản hoặc ảnh đối chiếu")}
          {field("leg", "Vật tư và chặng giao")}
          {field("access", "Đường vào", {
            direct: "Giao thẳng",
            transfer: "Phải sang tải",
          })}
          {s.access === "transfer" && field("depot", "Điểm sang tải")}
          {field("note", "Ghi nhận tại chỗ")}
        </div>
        <SitePhoto
          photo={s.photo}
          save={(photo) =>
            save(
              { ...change(s, { verified: false }), photo },
              photo ? "Đã lưu ảnh khảo sát" : "Đã xóa ảnh khảo sát",
            )
          }
        />
        {field(
          "verified",
          "Đã kiểm tra trách nhiệm, hiện trường và chứng cứ nhất quán",
        )}
      </div>
      <div className="card pad">
        <h3 id="site-quote" tabIndex={-1}>
          2 · Kiểm tra báo giá và chi phí phát sinh
        </h3>
        <div className="sc-grid">
          {field("current", "Mã báo giá hiện hành")}
          {field("version", "Mã bản đang rà")}
          {field("quoteLeg", "Vật tư và chặng theo báo giá")}
          {field("unit", "Đơn vị báo giá", { "đ/tấn": "đ/tấn", other: "Khác" })}
        </div>
        {field("quote", "Dòng báo giá, ví dụ “Chưa bao gồm phí trung chuyển”")}
        <p>
          Quy tắc đọc dòng giá •{" "}
          {scopeOf(s.quote) === "included"
            ? "Đã gồm"
            : scopeOf(s.quote) === "excluded"
              ? "Chưa gồm"
              : "Chưa xác định, cần làm rõ"}
        </p>
        <div className="sc-grid">
          {field("scope", "Phạm vi người rà xác định", {
            included: "Đã gồm",
            excluded: "Chưa gồm",
          })}
          {field("tons", "Khối lượng (tấn nguyên)")}
          {field("rate", "Đơn giá bổ sung (đ/tấn)")}
          {field("bid", "Giá dự thầu (đ)")}
          {field("base", "Chi phí nền (đ, trước điều chỉnh)")}
        </div>
        {field(
          "checked",
          "Đã đối chiếu đúng bản, đúng chặng, đơn vị và phạm vi giá",
        )}
      </div>
      <div className="card pad">
        <h3 id="site-shifts" tabIndex={-1}>
          3 · Khả năng hoàn thành trong số đêm được phép
        </h3>
        <div className="sc-grid">
          {field("permit", "Căn cứ khung giờ")}
          {field("hours", "Tổng giờ cần làm")}
          {field("limit", "Giờ hữu ích mỗi đêm")}
          {field("nights", "Số đêm được phép")}
        </div>
        {field("hoursChecked", "Đã kiểm tra căn cứ và số giờ nguyên")}
      </div>
      <button
        className="btn"
        onClick={(e) => e.currentTarget.closest("section")?.scrollIntoView()}
      >
        Xem kết quả và xác nhận
      </button>
    </section>
  );
}
