// Serves the trip planner and keeps every trip in data/trips.json. Needs Node 18 or newer, nothing else.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), zlib = require('zlib');
const { merge } = require('./merge');

const PUBLIC = path.join(__dirname, 'public');
const FILE = process.env.TRIPS_FILE || path.join(__dirname, 'data', 'trips.json');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'
};

const isTrip = (trip) => trip && Array.isArray(trip.stops);
const readTrips = (file) => {
  let contents;
  try { contents = fs.readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return {}; throw e; }
  const trips = JSON.parse(contents.replace(/^\uFEFF/, ''));
  if (!trips || typeof trips !== 'object' || Array.isArray(trips) || !Object.values(trips).every(isTrip)) {
    throw new Error('Expected a collection of trips in ' + file);
  }
  return trips;
};
// Writes a new file and then swaps it in, so a crash halfway can't damage the trips.
const writeTrips = (file, trips) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(trips, null, 2));
  fs.renameSync(file + '.tmp', file);
};

const send = (res, status, body, headers) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(JSON.stringify(body)); };
// Tells a page whether the trip changed since it was read.
const version = (trip) => crypto.createHash('sha1').update(JSON.stringify(trip)).digest('hex').slice(0, 16);
const readBody = async (req) => {
  const parts = []; let size = 0;
  for await (const part of req) { size += part.length; if (size > 1e6) throw new Error('too large'); parts.push(part); }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
};

async function api(req, res, id, file) {
  if (req.method === 'GET' && !id) {
    const trips = readTrips(file);
    return send(res, 200, trips, { 'X-Versions': JSON.stringify(Object.fromEntries(Object.entries(trips).map(([k, t]) => [k, version(t)]))) });
  }
  if (!/^[\w-]{1,64}$/.test(id || '') || id === '__proto__') return send(res, 404, { error: 'No such trip' });
  if (req.method === 'PUT') {
    let body; try { body = await readBody(req); } catch (e) { return send(res, 400, { error: 'Not a valid trip' }); }
    // A page sends the version it started from. If someone else saved since, it sends
    // { base, trip } instead, and both sets of changes are joined.
    const base = body && body.base, sent = base ? body.trip : body;
    if (!isTrip(sent) || (base && !isTrip(base))) return send(res, 400, { error: 'Not a valid trip' });
    const trips = readTrips(file), now = Object.hasOwn(trips, id) ? trips[id] : null, from = req.headers['if-match'];
    if (now && !base && from && from !== version(now)) return send(res, 409, { error: 'The trip was changed' });
    let trip = sent;
    if (now && base) { trip = merge(base, sent, now); if (!trip.stops.length) trip = { ...trip, stops: sent.stops }; }
    trips[id] = trip; writeTrips(file, trips);
    return send(res, 200, { ok: true, version: version(trip), ...(trip !== sent && { trip }) });
  }
  if (req.method === 'DELETE') { const trips = readTrips(file); delete trips[id]; writeTrips(file, trips); return send(res, 200, { ok: true }); }
  send(res, 405, { error: 'Not allowed' });
}

// This computer can always use the planner. With a share key, other devices can too, once they
// have opened the link that holds the key: it is then kept in a cookie.
const isKey = (text, key) => { const [a, b] = [text, key].map((x) => crypto.createHash('sha256').update(String(x)).digest()); return crypto.timingSafeEqual(a, b); };
const access = ({ remote, port, headers, key }) => {
  const own = ['localhost', '127.0.0.1'].map((host) => port === 80 ? host : host + ':' + port);
  const { host, origin, cookie = '' } = headers;
  if (origin && origin !== 'http://' + host && !(own.includes(host) && own.some((h) => origin === 'http://' + h))) return false;
  if (own.includes(host)) return /^(::ffff:)?127\.|^::1$/.test(remote);
  const given = cookie.split(/;\s*/).find((c) => c.startsWith('gaia='));
  return !!key && !!given && isKey(given.slice(5), key);
};
const NO_KEY = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Gaia</title><body style="font:16px/1.5 sans-serif;max-width:30em;margin:15vh auto;padding:0 20px"><h1>This planner is private</h1><p>Open the full link you were sent. It ends in <b>?key=…</b></p></body></html>';

// Compressed files are kept in memory until the file changes.
const packed = new Map();
const compressed = (file, etag) => {
  if (packed.get(file)?.etag !== etag) {
    const body = fs.promises.readFile(file).then((data) => new Promise((done, fail) => zlib.gzip(data, (e, gz) => e ? fail(e) : done(gz))));
    packed.set(file, { etag, body });
    body.catch(() => packed.delete(file));
  }
  return packed.get(file).body;
};

const createServer = ({ tripsFile = FILE, publicDir = PUBLIC, logError = console.error, key = '' } = {}) => http.createServer(async (req, res) => {
  try {
    // Only pages from this server may use it, so another website can't read or change the trips.
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const url = decodeURIComponent(pathname);
    if (key && req.method === 'GET' && url === '/' && searchParams.has('key') && isKey(searchParams.get('key'), key)) {
      res.writeHead(302, { Location: '/', 'Set-Cookie': `gaia=${key}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
      return res.end();
    }
    if (!access({ remote: req.socket.remoteAddress || '', port: req.socket.localPort, headers: req.headers, key })) {
      if (!key || url !== '/') return send(res, 403, { error: 'Not allowed' });
      res.writeHead(403, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' });
      return res.end(NO_KEY);
    }
    const m = url.match(/^\/api\/trips(?:\/([^/]*))?$/);
    if (m) return await api(req, res, m[1], tripsFile);
    const file = path.join(publicDir, url === '/' ? 'index.html' : url);
    if (!file.startsWith(publicDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found' });
    // The browser keeps its copy and only asks whether the file changed. Text is sent compressed.
    const { size, mtimeMs } = fs.statSync(file), type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const etag = `"${size.toString(36)}-${Math.round(mtimeMs).toString(36)}"`, headers = { 'Cache-Control': 'no-cache', ETag: etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    const small = /^(text|application\/json|image\/svg)/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const body = small && req.method !== 'HEAD' ? await compressed(file, etag) : null;
    res.writeHead(200, { ...headers, 'Content-Type': type, ...(small && { 'Content-Encoding': 'gzip' }), ...(body && { 'Content-Length': body.length }) });
    if (req.method === 'HEAD') return res.end();
    if (body) return res.end(body);
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (e) {
    logError(e.message);
    if (!res.headersSent) send(res, 500, { error: 'Something went wrong' });
  }
});

// The key stays the same between starts, so a link keeps working.
const shareKey = (file) => {
  try { const key = fs.readFileSync(file, 'utf8').trim(); if (/^[\w-]{16,}$/.test(key)) return key; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const key = crypto.randomBytes(15).toString('base64url');
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, key + '\n');
  return key;
};
const homeAddresses = () => Object.values(os.networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal && /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(a.address)).map((a) => a.address);

module.exports = { createServer, access, shareKey };
if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const share = process.argv.includes('--share'), key = share ? shareKey(path.join(path.dirname(FILE), 'share-key.txt')) : '';
  const server = createServer({ key });
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. The planner may already be running at http://localhost:${port}` : e.message);
    process.exitCode = 1;
  });
  server.listen(port, share ? '0.0.0.0' : '127.0.0.1', () => {
    const url = `http://localhost:${server.address().port}`;
    console.log(`Trip planner: ${url}`);
    if (share) {
      const links = homeAddresses().map((a) => `  http://${a}:${server.address().port}/?key=${key}`);
      console.log(links.length ? `\nFor another device on your home network, send this link:\n${links.join('\n')}\nAnyone on your network with the link can see and change your trips.\n` : '\nNo home network found, so other devices can\'t connect.\n');
    }
    console.log('Press Ctrl+C to stop.');
    // Let start.cmd open the browser only after the server is ready.
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      require('child_process').execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, (error) => {
        if (error) console.error(`Open ${url} in your browser.`);
      });
    }
  });
}
