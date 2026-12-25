import { test, expect } from "vitest";
import { seed } from "../src/model";
import { rank, methodWeight } from "../src/evidence";
import { norm } from "../src/engine";

// Synthetic retrieval probe. Each tuple gives a work item, a distractor and a relevant passage.
// This deliberately includes aliases in our local dictionary. It is not a blind evaluation.
const cases = [
  [
    "Lắp đặt khe co giãn",
    "Khe co giãn theo bảng tiên lượng.",
    "Kiểm tra cao độ, định vị khe nối bản mặt cầu và cố định bu lông neo.",
  ],
  [
    "Cọc khoan nhồi",
    "Khối lượng cọc khoan nhồi theo dự toán.",
    "Cọc nhồi được khoan tạo lỗ, sau đó hạ lồng thép.",
  ],
  [
    "Ván khuôn",
    "Đơn giá ván khuôn trong hồ sơ.",
    "Gia công cốp pha tại bãi và kiểm tra kích thước.",
  ],
  [
    "Thi công bê tông nhựa",
    "Hồ sơ mời thầu yêu cầu biện pháp thi công bê tông nhựa.",
    "Trước khi rải BTN, tổ kiểm tra bề mặt và nhiệt độ.",
  ],
  [
    "Sơn kẻ đường",
    "Danh sách vật tư sơn kẻ đường.",
    "Vạch sơn được định vị bằng dây lấy dấu và kiểm tra độ rộng.",
  ],
  [
    "Đầm nền",
    "Không thực hiện đầm nền trong phạm vi dự án.",
    "Dùng máy lu lèn từng lớp, đo độ chặt và nghiệm thu.",
  ],
  [
    "Kết cấu bê tông cốt thép",
    "Mục lục chương kết cấu bê tông cốt thép.",
    "Kiểm tra kích thước kết cấu BTCT sau khi tháo ván.",
  ],
  [
    "Bệ trụ cầu",
    "Tổng kinh phí bệ trụ cầu dự kiến theo bảng tiên lượng.",
    "Đài cọc trụ được định vị theo bản vẽ rồi kiểm tra cao độ.",
  ],
  [
    "Nạo vét kênh",
    "Danh mục nạo vét kênh.",
    "Máy đào gom bùn dưới lòng mương.",
  ],
  [
    "Đóng cọc tre",
    "Bảng đơn giá đóng cọc tre.",
    "Tổ máy đưa vật liệu tre xuống lớp bùn yếu.",
  ],
  [
    "Rải đá",
    "Kiểm tra giá rải đá trong bảng khối lượng.",
    "Rải đá theo từng lớp và kiểm tra độ chặt sau khi lu.",
  ],
  [
    "Đào đất",
    "Chi phí đào đất dự kiến.",
    "Đào đất, kiểm tra cao độ rồi nghiệm thu đáy hố.",
  ],
];
test("technical language reorders candidate passages, retaining page evidence", () => {
  expect(methodWeight("Bảng tổng hợp khối lượng dự toán")).toBeLessThan(0);
  expect(
    methodWeight("Kiểm tra cao độ trước khi rải từng lớp"),
  ).toBeGreaterThan(0);
  let baseline = 0,
    hits = 0,
    aliases = 0;
  for (const [i, [item, decoy, answer]] of cases.entries()) {
    const b = seed().bids[0],
      pages = i % 2 ? [answer, decoy] : [decoy, answer];
    b.docs.bptc!.pages = pages;
    const exact = pages.find((p) => norm(p).includes(norm(item)));
    if (exact === answer) baseline++;
    if (rank(b, item, false)[0]?.text === answer) aliases++;
    const top = rank(b, item)[0];
    if (top?.text === answer) hits++;
    if (top) expect(pages[top.ref.page - 1]).toContain(top.text);
  }
  console.log(
    "Synthetic top-1 retrieval / " +
      cases.length +
      " cases. First exact match: " +
      baseline +
      "; weighted terms + aliases: " +
      aliases +
      "; local ranking: " +
      hits,
  );
  expect(hits).toBeGreaterThan(baseline);
});
