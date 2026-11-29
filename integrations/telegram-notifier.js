use strict';
const env = process.env;
const enabled = (name) => String(env[name] ?? 'true').toLowerCase() === 'true';
const channel = env.TELEGRAM_CHANNEL_ID;
const token = env.TELEGRAM_BOT_TOKEN;
const site = env.WEBSITE_URL;

async function sendTelegram(text, eventToggle) {
  if (!enabled(eventToggle)) return { skipped: true, reason: 'notification disabled' };
  if (!token || !channel || !site) throw new Error('Missing TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL_ID, or WEBSITE_URL');
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = { chat_id: channel, text, parse_mode: 'HTML', disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: '🌐 BUKA WEBSITE WARUNG OTP', url: site }]] } };
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(`Telegram notification failed: ${data.description || response.status}`);
  return data;
}
const esc = (s) => String(s ?? '-').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
async function notifyDepositSuccess(d) {
  const msg = `<b>𝗪𝗔𝗥𝗨𝗡𝗚 𝗢𝗧𝗣 · 𝗗𝗘𝗣𝗢𝗦𝗜𝗧</b>\n━━━━━━━━━━━━━━\n💰 <b>DEPOSIT BERHASIL</b>\n👤 User: ${esc(d.username)}\n🆔 ID: <code>${esc(d.userId)}</code>\n💵 Nominal: <b>Rp${Number(d.amount).toLocaleString('id-ID')}</b>\n💳 Metode: ${esc(d.method || 'QRIS')}\n🧾 Trx: <code>${esc(d.transactionId)}</code>\n🕒 ${esc(d.time || new Date().toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}))} WIB\n━━━━━━━━━━━━━━\nSaldo dikredit setelah pembayaran terverifikasi.`;
  return sendTelegram(msg, 'ENABLE_DEPOSIT_SUCCESS_NOTIFY');
}
async function notifyOrderSuccess(o) {
  const msg = `<b>𝗪𝗔𝗥𝗨𝗡𝗚 𝗢𝗧𝗣 · 𝗢𝗥𝗗𝗘𝗥</b>\n━━━━━━━━━━━━━━\n📱 <b>ORDER NOKOS BERHASIL</b>\n👤 User: ${esc(o.username)}\n🆔 ID: <code>${esc(o.userId)}</code>\n🌍 Negara: ${esc(o.country)}\n📦 Layanan: ${esc(o.service)}\n💵 Harga: <b>Rp${Number(o.price).toLocaleString('id-ID')}</b>\n📞 Nomor: <code>${esc(o.phoneMasked || 'nomor disamarkan')}</code>\n🧾 Order: <code>${esc(o.orderId)}</code>\n🕒 ${esc(o.time || new Date().toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}))} WIB\n━━━━━━━━━━━━━━`;
  return sendTelegram(msg, 'ENABLE_ORDER_SUCCESS_NOTIFY');
}
async function notifyNewMember(a) {
  const ownerId = env.OWNER_TELEGRAM_ID;
  const memberMsg = `<b>𝗪𝗔𝗥𝗨𝗡𝗚 𝗢𝗧𝗣 · 𝗠𝗘𝗠𝗕𝗘𝗥 𝗕𝗔𝗥𝗨</b>\n━━━━━━━━━━━━━━\n🎉 <b>MEMBER BARU TERDAFTAR</b>\n👤 Nama: ${esc(a.name)}\n🔑 Username: <code>${esc(a.username)}</code>\n📧 Gmail: <code>${esc(a.email)}</code>\n🔐 Password: <i>disembunyikan (tidak dikirim melalui Telegram)</i>\n🆔 ID akun: <code>${esc(a.id)}</code>\n🕒 ${esc(a.createdAt || new Date().toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}))}\n━━━━━━━━━━━━━━`;
  if (!token || !ownerId) throw new Error('Missing TELEGRAM_BOT_TOKEN or OWNER_TELEGRAM_ID');
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = { chat_id: ownerId, text: memberMsg, parse_mode: 'HTML', disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: '🌐 BUKA WEBSITE WARUNG OTP', url: site }]] } };
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(`Telegram member notification failed: ${data.description || response.status}`);
  return data;
}
module.exports = { notifyDepositSuccess, notifyOrderSuccess, notifyNewMember };
