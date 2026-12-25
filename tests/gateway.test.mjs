import { test, expect } from "vitest";
import { Readable } from "node:stream";
import { review } from "../scripts/review.mjs";
async function run(env, origin = "http://127.0.0.1:5173") {
  const req = Readable.from([
    JSON.stringify({
      item: "Móng",
      candidates: ["Kiểm tra cao độ."],
      profile: "SECRET",
    }),
  ]);
  req.headers = {
    "content-type": "application/json",
    host: "127.0.0.1:5173",
    origin,
  };
  req.method = "POST";
  const res = {
    setHeader() {},
    end(data) {
      this.data = JSON.parse(data);
    },
  };
  await review(env, async (url, opts) => {
    expect(opts.body).not.toContain("SECRET");
    return Response.json({
      answer: JSON.stringify({ index: 0, quote: "Kiểm tra cao độ." }),
    });
  })(req, res);
  return res;
}
test("disabled without credentials", async () =>
  expect((await run({})).statusCode).toBe(503));
test("refuses external origins", async () =>
  expect((await run({}, "https://example.org")).statusCode).toBe(403));
test("mock team gateway only receives prompt and selected text", async () =>
  expect(
    (
      await run({
        VNPT_SMARTBOT_URL: "https://example.invalid",
        VNPT_TOKEN: "test",
      })
    ).data,
  ).toEqual({ index: 0, quote: "Kiểm tra cao độ." }));
