// Real roads and ferry lines between two places. Each one is looked up once on
// OpenStreetMap's services, then kept in this browser, so it also shows offline.
const ROUTER = 'https://routing.openstreetmap.de/routed-car/route/v1/driving/';
const FOOT_ROUTER = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/';
const FERRIES = 'https://overpass-api.de/api/interpreter';
const ROADS_KEY = 'trip-planner:roads';

// Google's polyline format: small numbers packed into text. Gives [longitude, latitude].
const unpackLine = (text) => {
  const line = []; let i = 0, lat = 0, lng = 0;
  const next = () => { let n = 0, shift = 0, b; do { b = text.charCodeAt(i++) - 63; n |= (b & 31) << shift; shift += 5; } while (b >= 32); return n & 1 ? ~(n >> 1) : n >> 1; };
  while (i < text.length) { lat += next(); lng += next(); line.push([lng / 1e5, lat / 1e5]); }
  return line;
};
const roadTime = (hours) => {
  const m = Math.round(hours * 6) * 10;
  return m < 60 ? Math.max(10, m) + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '');
};

const Roads = {
  known: null, lines: new Map(), queue: [], failed: new Set(), version: 0, changed() {},
  key: (kind, a, b) => [kind, ...a, ...b].join(),
  load() {
    if (this.known) return;
    this.known = new Map();
    try { this.known = new Map(Object.entries(JSON.parse(localStorage.getItem(ROADS_KEY)) || {})); } catch (e) {}
  },
  // { line, km, h }, or undefined when it isn't known (yet). kind is 'car' or 'ferry'.
  get(kind, a, b) {
    this.load();
    const key = this.key(kind, a, b), found = this.known.get(key);
    if (!found?.line) return undefined;
    if (!this.lines.has(key)) this.lines.set(key, typeof found.line === 'string' ? unpackLine(found.line) : found.line);
    return { ...found, line: this.lines.get(key) };
  },
  want(kind, a, b) {
    this.load();
    const key = this.key(kind, a, b);
    if (this.known.has(key) || this.failed.has(key) || this.queue.some((q) => q.key === key)) return;
    this.enqueue({ key, kind, a, b });
  },
  // Drops the lookups still waiting for journeys that are no longer on the route.
  only(keys) { this.queue = this.queue.filter((job, i) => !i || job.local || keys.has(job.key)); },
  enqueue(job) {
    // The head is already running. A visible local map gets the next slot,
    // ahead of any journeys still loading in the background.
    if (job.local) this.queue.splice(1, 0, job);
    else this.queue.push(job);
    if (this.queue.length === 1) this.run();
  },
  // One request at a time, with a pause, as these free services ask.
  async run() {
    while (this.queue.length) {
      const job = this.queue[0];
      if (job.local) await job.local();
      else await this.lookup(job);
      await new Promise((r) => setTimeout(r, 1000));
      this.queue.shift();
    }
  },
  async lookup({ key, kind, a, b }) {
    try {
      this.known.set(key, (kind === 'ferry' && await this.ferry(a, b)) || await this.road(a, b, kind === 'ferry') || {});
      try { localStorage.setItem(ROADS_KEY, JSON.stringify(Object.fromEntries(this.known))); } catch (e) {}
    } catch (e) { this.failed.add(key); }
    this.version++; this.changed();
  },
  async ask(url, options) {
    const r = await fetch(url, { ...options, signal: options?.signal || AbortSignal.timeout(25000) });
    if (!r.ok && r.status !== 400) throw new Error(String(r.status));
    return r.json();
  },
  async road(a, b, needsFerry) {
    const d = await this.ask(ROUTER + a.join() + ';' + b.join() + '?overview=full&geometries=polyline&steps=' + !!needsFerry);
    const r = d.routes?.[0];
    // No road there, or only one that starts far away, such as on another island.
    if (!r || d.waypoints.some((w) => w.distance > 20000)) return null;
    if (needsFerry && !r.legs.some((l) => l.steps.some((s) => s.mode === 'ferry'))) return null;
    return { line: r.geometry, km: Math.round(r.distance / 1000), h: r.duration / 3600 };
  },
  // The mapped ferry line with one end near each place.
  async ferry(a, b) {
    const near = (p) => '(around:30000,' + p[1] + ',' + p[0] + ')';
    const d = await this.ask(FERRIES, { method: 'POST', body: new URLSearchParams({ data: '[out:json][timeout:20];way[route=ferry]' + near(a) + '->.a;way.a' + near(b) + ';out geom;' }) });
    const off = (p, q) => Math.hypot((p[0] - q[0]) * Math.cos(p[1] * Math.PI / 180), p[1] - q[1]);
    const best = (d.elements || []).filter((w) => w.geometry?.length > 1).map((w) => {
      const line = w.geometry.map((p) => [p.lon, p.lat]), z = line.at(-1);
      const there = off(a, line[0]) + off(b, z), back = off(a, z) + off(b, line[0]);
      return { line: back < there ? line.reverse() : line, miss: Math.min(there, back) };
    }).sort((x, y) => x.miss - y.miss)[0];
    return best && best.miss < 0.6 ? { line: best.line } : null;
  },
};
if (typeof addEventListener === 'function') addEventListener('online', () => { Roads.failed.clear(); Roads.version++; Roads.changed(); });

// Local loops have their own bounded cache. Filtering and reordering can
// generate many combinations, none of which belong in the saved itinerary.
const LocalRoads = {
  storage: ROADS_KEY + ':loops',
  path(base, places) {
    return [base, ...places.map(p => p.at), base]
      .map(at => at.map(n => n.toFixed(5)).join()).join(';');
  },
  get(path) {
    if (!this.cache) {
      this.cache = new Map();
      try {
        const saved = JSON.parse(localStorage.getItem(this.storage) || '[]');
        for (const [key, road] of saved) {
          if (typeof road?.geometry === 'string' && Number.isFinite(road.km) && Number.isFinite(road.minutes)
              && Date.now() - road.time < 7 * 86400000) this.cache.set(key, road);
        }
      } catch { /* Storage is optional. */ }
    }
    return this.cache.get(path);
  },
  remember(path, road) {
    this.cache.set(path,road);
    if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value);
    // Keep only compact encoded lines on disk. Avoid synchronous storage
    // work in the frame that paints the result.
    const save = () => {
      let remaining = 240000;
      const recent = [...this.cache].reverse().filter(([key,r]) => {
        const size = key.length + r.geometry.length;
        if (size > remaining) return false;
        remaining -= size;
        return true;
      });
      try { localStorage.setItem(this.storage, JSON.stringify(recent.reverse())); } catch {}
    };
    if (window.requestIdleCallback) window.requestIdleCallback(save, {timeout:2000});
    else setTimeout(save,100);
  },
  // One ordered route request, including the return to base. No request on
  // pan, zoom or selection. Cancel both queued work and in-flight fetches.
  request({path, key, km, mode}, done) {
    const controller = new AbortController();
    let cancelled = false;
    const job = { local: async () => {
      const timeout = setTimeout(() => controller.abort(), 15000);
      let road = null;
      try {
        // Keep street-level turns on short loops. Let OSRM reduce the
        // geometry for long excursions before it reaches the browser.
        const detail = km > 120 ? 'simplified' : 'full';
        const router = mode === 'walking' ? FOOT_ROUTER : ROUTER;
        const data = await Roads.ask(router + path + '?overview=' + detail +
          '&geometries=polyline&steps=false&generate_hints=false', {signal:controller.signal});
        const r = data.routes?.[0];
        if (!cancelled && data.code === 'Ok' && r?.geometry && Number.isFinite(r.distance)
            && Number.isFinite(r.duration) && data.waypoints?.every(w => w.distance <= 1500)) {
          road = {geometry:r.geometry, km:r.distance / 1000, minutes:Math.round(r.duration / 60), time:Date.now()};
          this.remember(key,road);
        }
      } catch { /* Leave the labelled straight-line preview available. */ }
      finally { clearTimeout(timeout); }
      if (!cancelled) done(road);
    }};
    const timer = setTimeout(() => Roads.enqueue(job), 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      const index = Roads.queue.indexOf(job);
      if (index > 0) Roads.queue.splice(index,1);
      controller.abort();
    };
  }
};
