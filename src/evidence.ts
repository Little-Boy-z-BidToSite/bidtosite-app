import { lines, norm } from "./engine";
import type { Bid } from "./model";

// These terms broaden retrieval only. A synonym alone never closes a finding.
const terminology = [
  ["khe co gian", "khe gian no", "khe noi ban mat cau", "khe bien dang"],
  ["coc khoan nhoi", "coc nhoi", "coc khoan do tai cho"],
  ["be tong cot thep", "btct"],
  ["be tong nhua", "btn", "asphalt"],
  ["thoat nuoc", "cong doc", "cong ngang"],
  ["son ke duong", "vach son", "vach ke duong"],
  ["van khuon", "cop pha", "cot pha"],
  ["cot thep", "gia cong thep", "lap dung thep"],
  ["phong chay chua chay", "pccc"],
  ["an toan lao dong", "atld"],
  ["dam nen", "lu len", "dam chat"],
  ["be tru cau", "dai coc tru"],
];
const contains = (s: string, term: string) =>
  (" " + s + " ").includes(" " + term + " ");

// A small multinomial Naive Bayes classifier distinguishes procedures from
// administrative mentions. The original Vietnamese examples are synthetic.
// The model affects ordering only. Its output is not a compliance probability.
const training = [
  [
    "Nội dung hồ sơ mời thầu theo danh mục công việc.",
    "Chủ đầu tư yêu cầu nhà thầu cung cấp tài liệu.",
    "Bảng tổng hợp khối lượng và giá trị dự toán.",
    "Chưa lập biện pháp cho công tác này.",
    "Không thực hiện trong phạm vi dự án.",
    "Mục lục chương danh sách các hạng mục.",
    "Kế hoạch bổ sung hồ sơ sau khi ký hợp đồng.",
    "Tổng kinh phí dự kiến theo bảng tiên lượng.",
    "Tên công trình và địa điểm thi công.",
    "Danh sách vật tư kèm đơn giá chào thầu.",
  ],
  [
    "Kiểm tra cao độ trước khi lắp đặt.",
    "Định vị tim trục theo bản vẽ rồi kiểm tra kích thước.",
    "Vệ sinh bề mặt và cố định bu lông neo.",
    "Đo độ chặt sau từng lớp và nghiệm thu.",
    "Đầm từng lớp bằng máy lu trước khi rải.",
    "Khoan tạo lỗ, hạ lồng thép và đổ bê tông.",
    "Dùng máy bơm để thoát nước tại hố đào.",
    "Lắp dựng theo trình tự và kiểm tra khoảng cách.",
    "Gia công tại bãi, vận chuyển và lắp đặt.",
    "Căng dây lấy dấu, làm sạch bề mặt rồi sơn.",
  ],
];
function features(s: string) {
  const words = norm(s).split(" ");
  return [...words, ...words.slice(1).map((v, i) => words[i] + " " + v)];
}
const vocab = new Set<string>();
const classes = training.map((group) => {
  const counts = new Map<string, number>(),
    tokens = group.flatMap(features);
  for (const token of tokens) {
    vocab.add(token);
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  return (s: string) =>
    ((counts.get(s) || 0) + 1) / (tokens.length + vocab.size);
});
export function methodWeight(text: string) {
  const odds = features(text)
    .filter((t) => vocab.has(t))
    .reduce((sum, t) => sum + Math.log(classes[1](t) / classes[0](t)), 0);
  return Math.tanh(odds / 4);
}
export function rank(b: Bid, item: string, rerank = true) {
  const query = norm(item);
  const terms = new Set(query.split(" ").filter((t) => t.length > 1));
  const aliases = terminology
    .filter((group) => group.some((t) => contains(query, t)))
    .flat();
  const refs = lines(b, "bptc");
  const docs = refs.map((ref, i) => {
    const next = refs[i + 1];
    const text = [
      ref.text,
      next?.page === ref.page && next.section === ref.section ? next.text : "",
    ]
      .join(" ")
      .trim()
      .slice(0, 650);
    return { ref, text, body: norm(text) };
  });
  const weights = [...terms].map((term) => ({
    term,
    w:
      Math.log(
        (docs.length + 1) /
          (1 + docs.filter((d) => contains(d.body, term)).length),
      ) + 1,
  }));
  const mass = weights.reduce((sum, x) => sum + x.w, 0) || 1;
  const candidates = docs
    .map(({ ref, text, body }) => {
      const literal =
        weights.reduce((v, x) => v + (contains(body, x.term) ? x.w : 0), 0) /
        mass;
      const similarity = Math.max(
        literal,
        aliases.some((t) => contains(body, t)) ? 0.9 : 0,
      );
      const score =
        similarity > 0
          ? similarity * (1 + (rerank ? 0.3 * methodWeight(text) : 0))
          : 0;
      return { ref, text, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const choices: typeof candidates = [];
  for (const c of candidates) {
    if (
      !choices.some((x) => x.text.includes(c.text) || c.text.includes(x.text))
    )
      choices.push(c);
    if (choices.length === 3) break;
  }
  return choices;
}
