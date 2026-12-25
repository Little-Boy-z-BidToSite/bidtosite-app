import type { Bid } from "./model";
import { schedule, priceCheck } from "./planning";

function Checks({
  result,
  ok,
}: {
  result: ReturnType<typeof schedule>;
  ok: string;
}) {
  return (
    <div aria-live="polite" className="planning-checks">
      {result.warnings.map((warning, i) => (
        <p className="notice" key={i}>
          {warning}
        </p>
      ))}
      {!result.warnings.length && !result.missing.length && (
        <span className="chip mint">{ok}</span>
      )}
      {result.missing.length > 0 && (
        <details open={result.rows.length === 0}>
          <summary>Cần kiểm tra thêm ({result.missing.length})</summary>
          {result.missing.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </details>
      )}
      {result.rows.length > 0 && (
        <details>
          <summary>Xem dữ liệu đã đối chiếu</summary>
          {result.rows.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </details>
      )}
    </div>
  );
}
export function PlanningPanel({
  bid,
  all,
  update,
}: {
  bid: Bid;
  all: Bid[];
  update: (b: Bid, note?: string) => void;
}) {
  const equipment = schedule(bid, all),
    prices = priceCheck(bid.quotation);
  return (
    <section className="stack planning">
      <div>
        <h2>Kiểm tra trước khi chốt gói</h2>
        <p>
          Dán các cột từ bảng tính, không kèm tiêu đề. Có thể dùng dấu chấm phẩy
          để ngăn cột. Mỗi dòng lưu trên máy, tách khỏi điểm năng lực.
        </p>
      </div>
      <div className="grid2">
        <section className="card pad stack">
          <h3>Lịch huy động máy</h3>
          <label>
            Mã máy · Từ ngày · Đến ngày
            <textarea
              aria-label="Lịch huy động máy"
              rows={3}
              placeholder="M01;10/01/2027;15/01/2027"
              value={bid.equipment ?? ""}
              onChange={(e) =>
                update({ ...bid, equipment: e.target.value }, "Đã lưu lịch máy")
              }
            />
          </label>
          <small>
            Tính cả ngày đầu và cuối. Dùng cùng mã cho cùng một máy ở các gói.
            Bỏ qua gói không tham gia. Gói mẫu chỉ so với gói mẫu.
          </small>
          <Checks result={equipment} ok="Không trùng trong các lịch đã nhập" />
        </section>
        <section className="card pad stack">
          <h3>Đối chiếu bảng giá</h3>
          <label>
            Mã dòng · Khối lượng · Đơn giá · Thành tiền
            <textarea
              aria-label="Bảng giá từng dòng"
              rows={3}
              placeholder={"A01;10;120000;1220000\nB02;5;80000;380000"}
              value={bid.quotation ?? ""}
              onChange={(e) =>
                update({ ...bid, quotation: e.target.value }, "Đã lưu bảng giá")
              }
            />
          </label>
          <small>
            Nhập đồng nguyên, không tách hàng nghìn. Khối lượng dùng dấu phẩy
            thập phân. Chênh lệch bằng số nhập trừ số tính lại.
          </small>
          <Checks result={prices} ok="Các dòng đã nhập khớp phép nhân" />
        </section>
      </div>
      <small>
        Lịch và giá do đội nhập riêng. Đối chiếu lại khi thay hồ sơ. Cảnh báo
        chỉ gợi ý kiểm tra, không tự sửa giá hay loại gói.
      </small>
    </section>
  );
}
