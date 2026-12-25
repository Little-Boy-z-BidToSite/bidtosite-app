export type Doc = {
  name: string;
  pages: string[];
  unit: "Trang" | "Phần" | "Đoạn";
  sample?: boolean;
};
export type Kind = "hsmt" | "boq" | "bptc";
export const labels = {
  hsmt: "Hồ sơ mời thầu",
  boq: "Bảng tiên lượng",
  bptc: "Biện pháp thi công",
};
export type Profile = {
  company: string;
  revenue: string[];
  contracts: string;
  years: string;
  certs: string;
};
export type Std = { code: string; replacement: string; source: string };
export type Review = { state: string; note: string; at: string };
export type Bid = {
  site?: import("./site").Site;
  id: string;
  name: string;
  location: string;
  grade: string;
  code: string;
  date: string;
  docs: Partial<Record<Kind, Doc>>;
  reviews: Record<string, Review>;
  sample?: boolean;
  decision?: string;
  equipment?: string;
  quotation?: string;
  guaranteeDays?: string;
  guaranteeStart?: string;
  guaranteeEnd?: string;
  reviewHours?: string;
  priority?: string;
};
export type DB = {
  reviewCapacity?: Partial<Record<"sample" | "real", string>>;
  bids: Bid[];
  profile: Profile;
  sampleProfile: Profile;
  standards: Std[];
};
export type Ref = { kind: Kind; page: number; text: string; section: string };
export type Issue = {
  title: string;
  detail: string;
  ref: Ref;
  level: "Cao" | "Vừa";
  id: string;
  related?: Ref;
};
export const example: Profile = {
  company: "Công ty Xây dựng An Việt (mẫu)",
  revenue: ["120", "150", "180"],
  contracts: "85\n62\n40",
  years: "10",
  certs: "Chỉ huy trưởng hạng II\nGiám sát hạng II",
};
export const blank: Profile = {
  company: "",
  revenue: ["", "", ""],
  contracts: "",
  years: "",
  certs: "",
};
export const standards: Std[] = ["2737:1995", "2737:2023", "4453:1995"].map(
  (id, i) => ({
    code: "TCVN " + id,
    replacement: i ? "" : "TCVN 2737:2023",
    source:
      "https://tieuchuan.vsqi.gov.vn/tieuchuan/view?sohieu=TCVN+" +
      id.replace(":", "%3A"),
  }),
);
export function seed(): DB {
  const bids: Bid[] = [
    "Xây dựng cầu An Phú",
    "Trường THCS Bình Minh",
    "Nâng cấp đường tỉnh 823",
    "Nhà máy nước Tân Phước",
    "Trung tâm y tế Hòa Bình",
  ].map((name, i) => {
    const location = [
        "TP. Hồ Chí Minh",
        "Đà Nẵng",
        "Tây Ninh",
        "Đồng Tháp",
        "Hà Nội",
      ][i],
      code = ["XL-01", "XD-03", "GT-02", "XL-05", "XD-08"][i];
    const doc = (name: string, ...pages: string[]): Doc => ({
      name: name + "_" + code + ".txt",
      pages,
      unit: "Trang",
      sample: true,
    });
    const info =
      "Tên dự án: " + name + "\nĐịa điểm: " + location + "\nCấp công trình: II";
    const hsmt = doc(
      "E-HSMT",
      "CHƯƠNG I. THÔNG TIN GÓI THẦU\n" + info + "\nSố hiệu gói thầu: " + code,
      "CHƯƠNG III. TIÊU CHÍ ĐÁNH GIÁ\nDoanh thu bình quân 3 năm gần nhất tối thiểu " +
        [130, 160, 120, 200, 80][i] +
        " tỷ đồng.\nSố hợp đồng tương tự: tối thiểu 2 hợp đồng.\nGiá trị mỗi hợp đồng tương tự từ " +
        [60, 60, 55, 95, 40][i] +
        " tỷ đồng.\nKinh nghiệm thi công: ít nhất " +
        (i === 3 ? 12 : 5) +
        " năm.\nChứng chỉ: Chỉ huy trưởng hạng II\nChứng chỉ: Giám sát hạng " +
        (i === 1 ? "I" : "II"),
    );
    const docs: Bid["docs"] = { hsmt };
    if (i === 0 || i === 2 || i === 4) {
      const tasks =
        i === 0
          ? ["Cọc khoan nhồi", "Bệ trụ cầu", "Lắp đặt khe co giãn"]
          : i === 2
            ? ["Thi công nền đường", "Rải bê tông nhựa", "Sơn kẻ đường"]
            : ["Đào đất", "Thi công móng", "Xây tường"];
      docs.boq = doc(
        "BOQ",
        "BẢNG TIÊN LƯỢNG\n" +
          tasks.map((t, j) => "Hạng mục " + (j + 1) + ": " + t).join("\n"),
      );
      docs.bptc = doc(
        "BPTC",
        "CHƯƠNG I. THUYẾT MINH\n" +
          info +
          "\nTiêu chuẩn áp dụng: TCVN 4453:1995",
        "CHƯƠNG II. TỔ CHỨC THI CÔNG\n" +
          (i === 4
            ? info
            : "Tên dự án: Xây dựng cầu Bình An\nĐịa điểm thi công: Đồng Nai") +
          "\nBố trí lán trại và đường công vụ theo bản vẽ.",
        "CHƯƠNG III. BIỆN PHÁP CHI TIẾT\n1. " +
          tasks[0] +
          "\n" +
          [
            "Định vị tim cọc, hạ ống vách và kiểm tra chiều sâu trước khi đổ bê tông.",
            "",
            "Bố trí các lớp đắp và kiểm tra độ chặt theo chỉ dẫn kỹ thuật.",
            "",
            "Định vị hố đào, kiểm tra cao độ đáy hố.",
          ][i],
        "2. " +
          tasks[1] +
          "\nLập kế hoạch huy động thiết bị, kiểm tra vật liệu trước khi thi công.\n" +
          (i === 0
            ? "Cấp công trình: III\nÁp dụng TCVN 2737:1995 cho kết cấu tạm."
            : "3. " +
              tasks[2] +
              "\nKiểm tra bề mặt và nghiệm thu theo từng phân đoạn."),
      );
    }
    return {
      id: "sample" + i,
      name,
      location,
      grade: "II",
      code,
      date: [
        "2027-01-08",
        "2027-01-12",
        "2027-01-16",
        "2027-01-20",
        "2027-01-23",
      ][i],
      docs,
      reviews: {},
      sample: true,
    };
  });
  return { bids, profile: blank, sampleProfile: example, standards };
}
