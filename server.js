// Голосовалка. Node 18+, без зависимостей. Запуск: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = +process.env.PORT || 3000;
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DIR, 'state.json');
fs.mkdirSync(DIR, { recursive: true });

let s = {
  title: 'Конкурс талантов', teams: ['Команда 1', 'Команда 2', 'Команда 3', 'Команда 4'], logo: null, logoV: 0,
  open: false, hidden: true, round: 1, key: crypto.randomBytes(9).toString('base64url'),
  votes: {}, // случайный номер браузера -> индекс команды. Ни IP, ни времени, ни имён.
};
if (fs.existsSync(FILE)) s = { ...s, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
if (process.env.ADMIN_KEY) s.key = process.env.ADMIN_KEY;

let timer = null;
function flush() {
  clearTimeout(timer); timer = null;
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(s), { mode: 0o600 });
  fs.renameSync(FILE + '.tmp', FILE);
}
const save = () => { timer ??= setTimeout(flush, 200); };
flush();
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { flush(); process.exit(0); });

const counts = () => { const c = s.teams.map(() => 0); for (const t of Object.values(s.votes)) c[t]++; return c; };
const view = (admin) => ({
  title: s.title, logo: s.logo ? s.logoV : 'green-sm', teams: s.teams, open: s.open, hidden: s.hidden, round: s.round,
  total: Object.keys(s.votes).length, counts: admin || !s.hidden ? counts() : null,
});
const isAdmin = (req) => {
  const h = (v) => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(h(decodeURIComponent(req.headers['x-key'] || '')), h(s.key));
};
const uid = (req) => /(?:^|;\s*)voter=([\w-]{22})(?:;|$)/.exec(req.headers.cookie || '')?.[1];

const types = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2' };
const files = { '/': 'vote.html', '/screen': 'screen.html', '/admin': 'admin.html', '/style.css': 'style.css', '/qr.js': 'qr.js', '/scene.js': 'scene.js', '/cyr.woff2': 'cyr.woff2', '/lat.woff2': 'lat.woff2' };
const LOGO = path.join(DIR, 'logo');
// Тип определяем по содержимому, а не по имени файла
function kind(b) {
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (b.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (/^\s*(<\?xml|<!--|<!doctype svg|<svg)/i.test(b.toString('utf8', 0, 200)) && b.includes('<svg')) return 'image/svg+xml';
  return null;
}

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function body(req) {
  let b = '';
  for await (const c of req) { b += c; if (b.length > 4096) throw 0; }
  const o = JSON.parse(b || '{}');
  if (!o || typeof o !== 'object') throw 0;
  return o;
}

http.createServer(async (req, res) => {
  try {
    const p = req.url.split('?')[0], id = uid(req);
    if (req.method === 'GET' && files[p]) {
      const h = { 'content-type': types[files[p].split('.').pop()], 'cache-control': 'no-cache', 'referrer-policy': 'no-referrer' };
      if (p === '/' && !id) h['set-cookie'] = `voter=${crypto.randomBytes(16).toString('base64url')}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax` +
        (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');
      res.writeHead(200, h);
      return res.end(fs.readFileSync(path.join(__dirname, 'public', files[p])));
    }
    if (p === '/logo' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': s.logo || 'image/png', 'cache-control': 'max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
      return res.end(fs.readFileSync(s.logo ? LOGO : path.join(__dirname, 'public', 'logo.png')));
    }
    if (p === '/api/logo' && req.method === 'POST') {
      if (!isAdmin(req)) return json(res, 401, { error: 'Неверный ключ.' });
      const parts = []; let n = 0;
      for await (const c of req) { if ((n += c.length) <= 2e6) parts.push(c); }
      if (n > 2e6) return json(res, 413, { error: 'Файл больше 2 МБ.' });
      const b = Buffer.concat(parts), type = kind(b);
      if (!type) return json(res, 400, { error: 'Нужен PNG, SVG, JPG или WebP.' });
      fs.writeFileSync(LOGO, b); s.logo = type; s.logoV++; save();
      return json(res, 200, view(true));
    }
    if (p === '/api/state' && req.method === 'GET') return json(res, 200, { ...view(false), mine: s.votes[id] ?? null });
    if (p === '/api/vote' && req.method === 'POST') {
      const { team, round } = await body(req);
      if (!id) return json(res, 403, { error: 'Браузер блокирует cookies. Откройте ссылку в Safari или Chrome.' });
      if (!s.open) return json(res, 409, { error: 'Голосование сейчас закрыто.' });
      if (round !== s.round) return json(res, 409, { error: 'Начался новый раунд, выберите ещё раз.' });
      if (!Number.isInteger(team) || !(team in s.teams)) return json(res, 400, { error: 'Нет такой команды.' });
      s.votes[id] = team; save();
      return json(res, 200, { ...view(false), mine: team });
    }
    if (p === '/api/admin') {
      if (!isAdmin(req)) return json(res, 401, { error: 'Неверный ключ.' });
      if (req.method === 'POST') {
        const b = await body(req);
        if (typeof b.open === 'boolean') s.open = b.open;
        if (typeof b.hidden === 'boolean') s.hidden = b.hidden;
        if (typeof b.title === 'string' && b.title.trim()) s.title = b.title.trim().slice(0, 60);
        if (Array.isArray(b.teams) && b.teams.length === s.teams.length)
          s.teams = b.teams.map((t, i) => String(t).trim().slice(0, 40) || `Команда ${i + 1}`);
        if (b.reset === true) { s.votes = {}; s.round++; s.open = false; s.hidden = true; }
        save();
      }
      return json(res, 200, view(true));
    }
    json(res, 404, { error: 'Не найдено' });
  } catch { if (!res.headersSent) json(res, 400, { error: 'Неверный запрос' }); else res.end(); }
}).listen(PORT, process.env.HOST || '0.0.0.0', () => {
  console.log(`Голосование:  http://localhost:${PORT}/\nЭкран зала:   http://localhost:${PORT}/screen\nПульт:        http://localhost:${PORT}/admin#${s.key}`);
});
