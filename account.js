'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const DB_DIR = path.join(__dirname, 'database');
const DB_FILE = path.join(DB_DIR, 'accounts.json');
const LEGACY_DB_FILE = path.join(__dirname, 'account.json');

function loadDB() {
  try { if (!fs.existsSync(DB_FILE)) { if (fs.existsSync(LEGACY_DB_FILE)) { const legacy = JSON.parse(fs.readFileSync(LEGACY_DB_FILE, 'utf8')); if (Array.isArray(legacy)) { saveDB(legacy); return legacy; } } return []; } const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); return Array.isArray(data) ? data : []; }
  catch (e) { console.error('Gagal membaca database akun:', e.message); throw new Error('Database akun tidak dapat dibaca.'); }
}
function saveDB(users) {
  fs.mkdirSync(DB_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}
function safeUser(user) { return { id: user.id, name: user.name, username: user.username, email: user.email, balance: Number(user.balance || 0), createdAt: user.createdAt }; }
async function createAccount({ name, username, email, password }) {
  username = String(username || '').trim().toLowerCase(); email = String(email || '').trim().toLowerCase(); password = String(password || '');
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error('Username harus 3–24 karakter (huruf, angka, underscore).');
  if (password.length < 6 || password.length > 72) throw new Error('Password harus 6–72 karakter.');
  const users = loadDB();
  if (users.some(u => u.username === username)) throw new Error('Username sudah dipakai.');
  if (email && users.some(u => u.email === email)) throw new Error('Email sudah dipakai.');
  const user = { id: crypto.randomUUID(), name: String(name || username).trim().slice(0,80), username, email, pass: await bcrypt.hash(password, 12), balance: 0, createdAt: new Date().toISOString() };
  users.push(user); saveDB(users); return safeUser(user);
}
async function verifyLogin({ usernameOrEmail, password }) {
  const key = String(usernameOrEmail || '').trim().toLowerCase(); const users = loadDB();
  const user = users.find(u => u.username === key || u.email === key); if (!user) return null;
  let valid = false;
  if (String(user.pass || '').startsWith('$2')) valid = await bcrypt.compare(String(password || ''), user.pass);
  else { const legacy = crypto.createHash('sha256').update(String(password || '') + 'market-otp-salt').digest('hex'); const oldHash=Buffer.from(user.pass || ''); const newHash=Buffer.from(legacy); valid = oldHash.length===newHash.length && crypto.timingSafeEqual(oldHash,newHash); if (valid) user.pass = await bcrypt.hash(String(password), 12); }
  if (!valid) return null;
  if (user.balance == null) user.balance = 0;
  saveDB(users); return safeUser(user);
}
function getAccountByUsername(username) { const user = loadDB().find(u => u.username === String(username || '').toLowerCase()); return user ? safeUser(user) : null; }
function getAccountById(id) { const user = loadDB().find(u => u.id === id); return user || null; }
function updateAccount(id, updater) { const users = loadDB(); const i = users.findIndex(u => u.id === id); if (i < 0) throw new Error('Akun tidak ditemukan.'); updater(users[i]); saveDB(users); return safeUser(users[i]); }
module.exports = { createAccount, verifyLogin, getAccountByUsername, getAccountById, updateAccount, safeUser };
