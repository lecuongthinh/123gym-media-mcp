// Kiểm tra chữ ký webhook GHL (header X-GHL-Signature, thuật toán Ed25519) — xác nhận request THẬT SỰ đến từ
// GHL, không phải ai đó gọi giả vào /webhooks/ghl để ép app đọc lại dữ liệu liên tục. Khoá công khai lấy từ
// tài liệu chính thức (Marketplace App > Advanced Settings > Webhooks > mục Security), không đổi theo app.
// Chữ ký ký trên ĐÚNG BYTE THÔ của phần thân request — không được parse JSON rồi stringify lại trước khi
// kiểm tra, vì thứ tự field/khoảng trắng có thể khác bản gốc và làm chữ ký đúng bị coi là sai.
import crypto from "crypto";

// Khoá công khai HighLevel XOAY lúc 2026-12-21 07:30 UTC (đối chiếu tài liệu chính thức
// https://marketplace.gohighlevel.com/docs/webhook/WebhookIntegrationGuide/): trước giờ đó ký bằng khoá CŨ, từ đó
// CHỈ ký bằng khoá MỚI. Chấp nhận chữ ký khớp BẤT KỲ khoá nào trong hai khoá, vì route kiểm chữ ký ở đây chặn hẳn
// (401) — chỉ giữ khoá cũ thì mọi webhook (kể cả OpportunityStageUpdate) bị từ chối ngay sau giờ đổi.
// Việc còn lại sau mốc đó: xoá CURRENT_KEY khỏi mảng GHL_PUBLIC_KEYS.
const NEW_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAzhX2Zu2n99HuGVhwjXS13e9gkypdaI/p6YN8XLpFLOY=
-----END PUBLIC KEY-----`;
const CURRENT_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAi2HR1srL4o18O8BRa7gVJY7G7bupbN3H9AwJrHCDiOg=
-----END PUBLIC KEY-----`;
export const GHL_PUBLIC_KEYS = [NEW_KEY, CURRENT_KEY];

// `keys`: một chuỗi PEM hoặc mảng PEM. Đúng khi chữ ký khớp ÍT NHẤT một khoá. Không bao giờ ném lỗi.
export function verifyGhlSignature(rawBody, signatureB64, keys = GHL_PUBLIC_KEYS) {
  if (!signatureB64 || !rawBody) return false;
  let sig, body;
  try {
    sig = Buffer.from(String(signatureB64), "base64");
    body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), "utf8");
  } catch {
    return false;
  }
  for (const pem of [].concat(keys)) {
    try { if (crypto.verify(null, body, pem, sig)) return true; } catch { /* khoá hỏng — thử khoá kế tiếp */ }
  }
  return false;
}
