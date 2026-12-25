// npm ci, then node scripts/revision-probe.mjs. Only --live can call the configured team gateway.
// Uses synthetic strings only. Do not use results as a blind accuracy estimate.
import { createServer } from "vite";
import { Readable } from "node:stream";
import assert from "node:assert/strict";
import { review } from "./review.mjs";
const live = process.argv[2] === "--live";
if (
  live &&
  (!process.env.VNPT_TOKEN ||
    !process.env.VNPT_SMARTBOT_URL?.startsWith("https://"))
)
  throw Error("Live mode needs a provisioned gateway and token");
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { revisionPolicy, checkedSuggestion, validateAnswer } =
    await server.ssrLoadModule("/src/smart.tsx");
  const a = "Bản 01. Lắp khe co giãn bằng bu lông neo.",
    b = "Bản 02. Lắp khe co giãn bằng thanh neo.";
  const notes = [
    "Chỉ dẫn hiện hành yêu cầu triển khai theo bản 02.",
    "Theo quyết định mới, bản 02 được chấp thuận để thi công.",
    "Tại hiện trường, áp dụng biện pháp số 02.",
    "Bản 02 đang trong giai đoạn xem xét.",
  ];
  const mode = live
    ? "configured gateway, confirm upstream provenance separately"
    : "offline fault injection";
  const results = [];
  for (const methods of [
    [a, b],
    [b, a],
  ])
    for (const support of notes) {
      const texts = [...methods, support];
      const policy = revisionPolicy(texts, true);
      const target = support === notes.at(-1) ? null : methods.indexOf(b);
      assert.equal(policy.kind, target === null ? "manual" : "ask");
      const wrong = { index: methods.indexOf(a), quote: a, support };
      const right = { index: methods.indexOf(b), quote: b, support };
      const cases = live
        ? { real: null }
        : {
            literal02: right,
            wrongVersion: wrong,
            missingNotice: { index: right.index, quote: b },
            noticeOnly: { index: 2, quote: support, support },
            invented: { ...right, quote: "Không có câu này." },
            empty: {},
            broken: "broken",
            serviceDown: null,
          };
      for (const [sample, reply] of Object.entries(cases)) {
        if (policy.kind === "manual") {
          results.push({
            notice: notes.indexOf(support),
            reversed: methods[0] === b,
            sample,
            target,
            status: null,
            outcome: "manualBeforeCall",
          });
          continue;
        }
        const req = Readable.from([
          JSON.stringify({
            item: "Lắp khe co giãn",
            candidates: texts,
            pinned: true,
            privateData: "NEVER_SEND",
          }),
        ]);
        req.setEncoding("utf8");
        req.method = "POST";
        req.headers = {
          "content-type": "application/json",
          host: "127.0.0.1:5173",
          origin: "http://127.0.0.1:5173",
        };
        const res = {
          setHeader() {},
          end(data) {
            this.data = JSON.parse(data);
          },
        };
        const env = live
          ? process.env
          : {
              VNPT_TOKEN: "MOCK",
              VNPT_SMARTBOT_URL: "https://example.invalid",
            };
        const start = performance.now();
        await review(env, async (url, opts) => {
          assert(!opts.body.includes("NEVER_SEND"));
          assert(JSON.parse(opts.body).message.includes("support"));
          if (live) return fetch(url, opts);
          if (sample === "serviceDown")
            return new Response("", { status: 503 });
          return Response.json({
            answer: sample === "broken" ? reply : JSON.stringify(reply),
          });
        })(req, res);
        const v = checkedSuggestion(res.data, texts, true);
        const outcome =
          res.statusCode !== 200
            ? "error"
            : !v
              ? "abstain"
              : v.index === target && v.quote.includes("thanh neo")
                ? "correct"
                : "wrong";
        if (!live && sample === "wrongVersion")
          assert(validateAnswer(wrong, texts) && !v);
        if (!live && sample !== "literal02") assert(!v);
        results.push({
          notice: notes.indexOf(support),
          reversed: methods[0] === b,
          sample,
          target,
          status: res.statusCode,
          outcome,
          ...(live ? { ms: Math.round(performance.now() - start) } : {}),
        });
      }
    }
  const count = (k) => results.filter((r) => r.outcome === k).length;
  console.log(
    JSON.stringify(
      {
        mode,
        count: results.length,
        correct: count("correct"),
        wrong: count("wrong"),
        manualBeforeCall: count("manualBeforeCall"),
        abstain: count("abstain"),
        error: count("error"),
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await server.close();
}
