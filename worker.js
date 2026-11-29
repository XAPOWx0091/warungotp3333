const ALLOWED_ORIGINS = ['https://market-otp.my.id', 'https://market-otp.anakjbstore54.worker.dev', 'http://localhost:3071'];

function getCorsHeaders(origin) {
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResponse(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status: status,
    headers: { 'Content-Type': 'application/json', ...getCorsHeaders(origin) }
  });
}

function base64UrlEncode(obj) {
  const str = JSON.stringify(obj);
  const b64 = btoa(unescape(encodeURIComponent(str)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecodeToJson(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) { s += '='; }
  const decoded = atob(s);
  return JSON.parse(decodeURIComponent(escape(decoded)));
}

async function hashPassword(password) {
  const data = new TextEncoder().encode(password + 'market-otp-salt-rahasia-2026');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function makeToken(user, jwtSecret) {
  const header = base64UrlEncode({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode({ sub: user.id, username: user.username, name: user.name, iat: now, exp: now + 7 * 86400 });
  const input = header + '.' + payload;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(jwtSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input));
  const signatureArray = Array.from(new Uint8Array(signatureBuffer));
  let binary = '';
  for (let i = 0; i < signatureArray.length; i++) { binary += String.fromCharCode(signatureArray[i]); }
  const signature = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return input + '.' + signature;
}

async function verifyToken(token, jwtSecret) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const input = parts[0] + '.' + parts[1];
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(jwtSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    let sigString = parts[2].replace(/-/g, '+').replace(/_/g, '/');
    while (sigString.length % 4) { sigString += '='; }
    const sigBinary = atob(sigString);
    const sigBytes = new Uint8Array(sigBinary.length);
    for (let i = 0; i < sigBinary.length; i++) { sigBytes[i] = sigBinary.charCodeAt(i); }
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(input));
    if (!valid) return null;
    const payload = base64UrlDecodeToJson(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    return payload;
  } catch (e) { return null; }
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const cors = getCorsHeaders(origin);
    const JWT_SECRET = env.JWT_SECRET;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (!JWT_SECRET || JWT_SECRET.length < 32) {
      return jsonResponse({ message: 'ERROR: JWT_SECRET belum diisi minimal 32 karakter di Variables Worker.' }, 500, origin);
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (path === '/api/health' && method === 'GET') {
      return jsonResponse({ ok: true, time: new Date().toISOString() }, 200, origin);
    }

    if (path === '/api/register' && method === 'POST') {
      try {
        const body = await request.json();
        const name = (body.name || '').trim();
        const username = (body.username || '').trim().toLowerCase();
        const email = (body.email || '').trim().toLowerCase();
        const password = body.password || '';
        if (!username || !password) return jsonResponse({ message: 'Username dan password wajib diisi.' }, 400, origin);
        if (password.length < 6) return jsonResponse({ message: 'Password minimal 6 karakter.' }, 400, origin);
        const existing = await env.USERS.get('user:' + username);
        if (existing) return jsonResponse({ message: 'Username sudah dipakai.' }, 400, origin);
        if (email) {
          const existingEmail = await env.USERS.get('email:' + email);
          if (existingEmail) return jsonResponse({ message: 'Email sudah dipakai.' }, 400, origin);
        }
        const id = crypto.randomUUID();
        const hashed = await hashPassword(password);
        const user = { id, name: name || username, username, email, pass: hashed, createdAt: new Date().toISOString() };
        await env.USERS.put('user:' + username, JSON.stringify(user));
        if (email) await env.USERS.put('email:' + email, JSON.stringify(user));
        const token = await makeToken(user, JWT_SECRET);
        const safeUser = { id: user.id, name: user.name, username: user.username, email: user.email, createdAt: user.createdAt };
        return jsonResponse({ message: 'Registrasi berhasil', user: safeUser, token }, 201, origin);
      } catch (e) { return jsonResponse({ message: 'Registrasi gagal: ' + e.message }, 400, origin); }
    }

    if (path === '/api/login' && method === 'POST') {
      try {
        const body = await request.json();
        const usernameOrEmail = (body.usernameOrEmail || body.username || body.email || '').trim().toLowerCase();
        const password = body.password || '';
        if (!usernameOrEmail || !password) return jsonResponse({ message: 'Username/email dan password wajib.' }, 400, origin);
        let userStr = await env.USERS.get('user:' + usernameOrEmail);
        if (!userStr) userStr = await env.USERS.get('email:' + usernameOrEmail);
        if (!userStr) return jsonResponse({ message: 'Username/email atau password salah.' }, 401, origin);
        const user = JSON.parse(userStr);
        const hashed = await hashPassword(password);
        if (user.pass !== hashed) return jsonResponse({ message: 'Username/email atau password salah.' }, 401, origin);
        const token = await makeToken(user, JWT_SECRET);
        const safeUser = { id: user.id, name: user.name, username: user.username, email: user.email, createdAt: user.createdAt };
        return jsonResponse({ message: 'Login berhasil', user: safeUser, token }, 200, origin);
      } catch (e) { return jsonResponse({ message: 'Login gagal.' }, 400, origin); }
    }

    if (path === '/api/me' && method === 'GET') {
      const authHeader = request.headers.get('Authorization') || '';
      const token = authHeader.replace(/^Bearer\s+/i, '');
      if (!token) return jsonResponse({ message: 'Token tidak ada.' }, 401, origin);
      const payload = await verifyToken(token, JWT_SECRET);
      if (!payload) return jsonResponse({ message: 'Sesi tidak valid. Silakan login ulang.' }, 401, origin);
      const userStr = await env.USERS.get('user:' + payload.username.toLowerCase());
      if (!userStr) return jsonResponse({ message: 'User tidak ditemukan.' }, 401, origin);
      const user = JSON.parse(userStr);
      const safeUser = { id: user.id, name: user.name, username: user.username, email: user.email, createdAt: user.createdAt };
      return jsonResponse({ user: safeUser }, 200, origin);
    }

    return jsonResponse({ message: 'Not found: ' + path }, 404, origin);
  }
};