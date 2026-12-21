import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyGhlSignature, GHL_PUBLIC_KEYS } from "./src/center/app/webhook-signature.mjs";

const pair = () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return { privateKey, pem: publicKey.export({ type: "spki", format: "pem" }) };
};
const OLD = pair();
const NEW = pair();
const STRANGER = pair();
const KEYS = [NEW.pem, OLD.pem];
const BODY = '{"type":"OpportunityStageUpdate","locationId":"L1","id":"opp1","pipelineStageId":"s1"}';
const b64 = (k, body = BODY) => sign(null, Buffer.from(body), k.privateKey).toString("base64");

test("hai khoá trong code đúng là khoá mới và khoá cũ của HighLevel (theo tài liệu chính thức)", () => {
  assert.deepEqual(
    GHL_PUBLIC_KEYS.map((k) => k.split("\n")[1]),
    ["MCowBQYDK2VwAyEAzhX2Zu2n99HuGVhwjXS13e9gkypdaI/p6YN8XLpFLOY=", "MCowBQYDK2VwAyEAi2HR1srL4o18O8BRa7gVJY7G7bupbN3H9AwJrHCDiOg="]
  );
});

test("nhận chữ ký của khoá cũ (trước 07:30 UTC 21/12) và khoá mới (từ lúc đó)", () => {
  assert.equal(verifyGhlSignature(BODY, b64(OLD), KEYS), true);
  assert.equal(verifyGhlSignature(BODY, b64(NEW), KEYS), true);
});

test("từ chối khoá lạ, thân bị sửa, thiếu/rác chữ ký, thân rỗng; khoá hỏng không làm hỏng việc kiểm", () => {
  assert.equal(verifyGhlSignature(BODY, b64(STRANGER), KEYS), false);
  assert.equal(verifyGhlSignature(BODY + " ", b64(NEW), KEYS), false);
  assert.equal(verifyGhlSignature(BODY, undefined, KEYS), false);
  assert.equal(verifyGhlSignature(BODY, "", KEYS), false);
  assert.equal(verifyGhlSignature(BODY, "%%%rác%%%", KEYS), false);
  assert.equal(verifyGhlSignature("", b64(NEW), KEYS), false);
  assert.equal(verifyGhlSignature(BODY, b64(NEW), ["rác", NEW.pem]), true);
  assert.equal(verifyGhlSignature(BODY, b64(NEW), NEW.pem), true);
  assert.equal(verifyGhlSignature(BODY, b64(OLD), NEW.pem), false);
});

test("khoá mặc định (khoá thật của HighLevel) không nhận chữ ký do khoá khác ký", () => {
  assert.equal(verifyGhlSignature(BODY, b64(OLD)), false);
  assert.equal(verifyGhlSignature(BODY, b64(STRANGER)), false);
});

test("zalo-oa.mjs không còn bản sao khoá riêng, validGhlSignature chuyển cho bộ kiểm hai khoá", async () => {
  // Không import zalo-oa.mjs: nó nạp db.mjs (đòi DATABASE_URL, thử kết nối nền) — kiểm bằng nội dung file.
  const { readFile } = await import("node:fs/promises");
  const src = await readFile(new URL("./src/center/app/zalo-oa.mjs", import.meta.url), "utf8");
  assert.ok(!src.includes("BEGIN PUBLIC KEY"), "zalo-oa.mjs không được tự giữ khoá công khai");
  assert.match(src, /import \{ verifyGhlSignature \} from "\.\/webhook-signature\.mjs"/);
  assert.match(src, /export function validGhlSignature\(rawBody, signatureHeader\) \{\s*return verifyGhlSignature\(rawBody, signatureHeader\);/);
});
