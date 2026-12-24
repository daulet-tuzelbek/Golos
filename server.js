// Голосовалка. Node 18+, без зависимостей. Запуск: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = +process.env.PORT || 3000;
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DIR, 'state.json');
fs.mkdirSync(DIR, { recursive: true });

let s = {
  title: 'Конкурс талантов', teams: [1, 2, 3, 4].map((n) => ({ id: n - 1, name: `Команда ${n}` })), nextId: 4,
  open: false, hidden: true, round: 1, key: crypto.randomBytes(9).toString('base64url'),
  votes: {}, // случайный номер браузера -> id команды. Ни IP, ни времени, ни имён.
};
if (fs.existsSync(FILE)) s = { ...s, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
// Данные прежней версии: команды были строками, голоса ссылались на номер в списке
if (typeof s.teams[0] === 'string') { s.teams = s.teams.map((name, id) => ({ id, name })); s.nextId = s.teams.length; }
const MIN = 2, MAX = 12;
if (process.env.ADMIN_KEY) s.key = process.env.ADMIN_KEY;

let timer = null;
function flush() {
  clearTimeout(timer); timer = null;
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(s), { mode: 0o600 });
  fs.renameSync(FILE + '.tmp', FILE);
}
// Если диск заполнен, голоса живут в памяти, а запись повторяется каждые 5 секунд
const tryFlush = () => { try { flush(); } catch (e) { console.error('Не удалось сохранить:', e.code); timer = setTimeout(tryFlush, 5000); } };
const save = () => { timer ??= setTimeout(tryFlush, 200); };
tryFlush();
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { tryFlush(); process.exit(0); });

const counts = () => { const c = new Map(s.teams.map((t) => [t.id, 0])); for (const t of Object.values(s.votes)) c.set(t, c.get(t) + 1); return [...c.values()]; };
const view = (admin) => ({
  title: s.title, teams: s.teams, open: s.open, hidden: s.hidden, round: s.round,
  total: Object.keys(s.votes).length, counts: admin || !s.hidden ? counts() : null,
});
const isAdmin = (req) => {
  const h = (v) => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(h(decodeURIComponent(req.headers['x-key'] || '')), h(s.key));
};
const uid = (req) => /(?:^|;\s*)voter=([\w-]{22})(?:;|$)/.exec(req.headers.cookie || '')?.[1];

const types = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2', png: 'image/png' };
const files = { '/': 'host.html', '/vote': 'vote.html', '/admin': 'admin.html', '/logo.png': 'logo.png', '/style.css': 'style.css', '/qr.js': 'qr.js', '/scene.js': 'scene.js', '/cyr.woff2': 'cyr.woff2', '/lat.woff2': 'lat.woff2' };
function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function body(req) {
  let b = '';
  for await (const c of req) { b += c; if (b.length > 8192) throw 0; }
  const o = JSON.parse(b || '{}');
  if (!o || typeof o !== 'object') throw 0;
  return o;
}

http.createServer(async (req, res) => {
  try {
    const p = req.url.split('?')[0], id = uid(req);
    if (req.method === 'GET' && files[p]) {
      const h = { 'content-type': types[files[p].split('.').pop()], 'cache-control': 'no-cache', 'referrer-policy': 'no-referrer' };
      if (p === '/vote' && !id) h['set-cookie'] = `voter=${crypto.randomBytes(16).toString('base64url')}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax` +
        (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');
      res.writeHead(200, h);
      return res.end(fs.readFileSync(path.join(__dirname, 'public', files[p])));
    }
    if (p === '/screen') { res.writeHead(302, { location: '/' }); return res.end(); }
    if (p === '/api/state' && req.method === 'GET') return json(res, 200, { ...view(false), mine: s.votes[id] ?? null });
    if (p === '/api/vote' && req.method === 'POST') {
      const { team, round } = await body(req);
      if (!id) return json(res, 403, { error: 'Браузер блокирует cookies. Откройте ссылку в Safari или Chrome.' });
      if (!s.open) return json(res, 409, { error: 'Голосование сейчас закрыто.' });
      if (round !== s.round) return json(res, 409, { error: 'Начался новый раунд, выберите ещё раз.' });
      if (!s.teams.some((t) => t.id === team)) return json(res, 400, { error: 'Этой команды больше нет в списке. Выберите другую.' });
      s.votes[id] = team; save();
      return json(res, 200, { ...view(false), mine: team });
    }
    if (p === '/api/admin') {
      if (!isAdmin(req)) return json(res, 401, { error: 'Неверный ключ.' });
      if (req.method === 'POST') {
        const b = await body(req);
        if (Array.isArray(b.teams) && (b.teams.length < MIN || b.teams.length > MAX)) return json(res, 400, { error: `Команд может быть от ${MIN} до ${MAX}.` });
        if (typeof b.open === 'boolean') s.open = b.open;
        if (typeof b.hidden === 'boolean') s.hidden = b.hidden;
        if (typeof b.title === 'string' && b.title.trim()) s.title = b.title.trim().slice(0, 60);
        if (Array.isArray(b.teams)) {
          const left = new Set(s.teams.map((t) => t.id));
          s.teams = b.teams.map((t, i) => {
            const name = String(t?.name ?? '').trim().slice(0, 40) || `Команда ${i + 1}`;
            return { id: left.delete(t?.id) ? t.id : s.nextId++, name };
          });
          // Голоса за удалённые команды снимаются, эти гости смогут выбрать снова
          for (const [k, v] of Object.entries(s.votes)) if (left.has(v)) delete s.votes[k];
        }
        if (b.reset === true) { s.votes = {}; s.round++; s.open = false; s.hidden = true; }
        save();
      }
      return json(res, 200, view(true));
    }
    json(res, 404, { error: 'Не найдено' });
  } catch { if (!res.headersSent) json(res, 400, { error: 'Неверный запрос' }); else res.end(); }
}).listen(PORT, process.env.HOST || '0.0.0.0', () => {
  console.log(`Ссылка ведущего: http://localhost:${PORT}/#${s.key}\nСчёт для админа: http://localhost:${PORT}/admin#${s.key}`);
});
