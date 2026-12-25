import type { Bid } from "./model";
import { allocate, guarantee } from "./preparation";
export function PreparationPanel({
  bid,
  all,
  update,
  capacity,
  setCapacity,
}: {
  bid: Bid;
  all: Bid[];
  update: (b: Bid, note?: string) => void;
  capacity?: string;
  setCapacity: (value: string) => void;
}) {
  const g = guarantee(bid),
    plan = allocate(all, !!bid.sample, capacity);
  const numberInput = (
    k: "guaranteeDays" | "reviewHours" | "priority",
    label: string,
    example: string,
  ) => (
    <label>
      {label}
      <input
        inputMode="numeric"
        placeholder={example}
        value={bid[k] ?? ""}
        onChange={(e) => update({ ...bid, [k]: e.target.value })}
      />
    </label>
  );
  const dateInput = (k: "guaranteeStart" | "guaranteeEnd", label: string) => (
    <label>
      {label}
      <input
        type="date"
        value={bid[k] ?? ""}
        onChange={(e) => update({ ...bid, [k]: e.target.value })}
      />
    </label>
  );
  return (
    <div className="grid2 prep">
      <section className="card pad stack">
        <h3>Thời hạn bảo lãnh dự thầu</h3>
        {numberInput(
          "guaranteeDays",
          "Số ngày yêu cầu theo hồ sơ mời thầu",
          "90",
        )}
        <div className="grid2">
          {dateInput("guaranteeStart", "Thư có hiệu lực từ")}
          {dateInput("guaranteeEnd", "Đến hết ngày")}
        </div>
        <div className="planning-checks" aria-live="polite">
          <strong className={g.missing ? "notice" : ""}>{g.summary}</strong>
          {g.rows?.map((row) => (
            <p key={row}>{row}</p>
          ))}
        </div>
        <small>
          Tính hạn nộp{" "}
          {bid.date ? bid.date.split("-").reverse().join("/") : "(chưa nhập)"}{" "}
          là ngày đầu. Sửa hạn trong thông tin gói. Kiểm tra giờ và điều khoản
          trên thư gốc.
        </small>
      </section>
      <section className="card pad stack">
        <h3>Phân bổ giờ rà hồ sơ</h3>
        <label>
          Quỹ giờ chung của đợt rà (1–500)
          <input
            inputMode="numeric"
            placeholder="8"
            value={capacity ?? ""}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </label>
        <div className="grid2">
          {numberInput("reviewHours", "Giờ cần cho gói (1–500)", "6")}
          {numberInput("priority", "Điểm ưu tiên (1–100)", "9")}
        </div>
        <div className="planning-checks" aria-live="polite">
          <strong>{plan.summary}</strong>
          {plan.rows?.map((row, i) => (
            <p key={i}>{row}</p>
          ))}
          {plan.skipped.length > 0 && (
            <p className="notice">
              Thiếu hoặc sai dữ liệu · {plan.skipped.join(", ")}
            </p>
          )}
        </div>
        <small>
          Nhập giờ và điểm ở từng gói cùng đợt, xóa cả hai để bỏ gói khỏi phép
          tính. Tối đa hóa tổng điểm, bỏ qua No-Go. Gói mẫu tách riêng. Đội tự
          kiểm tra hạn và quyết định.
        </small>
      </section>
    </div>
  );
}
