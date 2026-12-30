// Trip planner. Preact + htm, no build step. data.js holds the built-in ideas, places.js the world's places and the map.
const { html, render, Component } = window.htmPreact;

const DAY = 86400000;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PAL = ['#e65b35', '#198c83', '#dc8c25', '#8961b4', '#407cc3', '#ba547a', '#518241', '#486078'];
const CAT = [['Stay', '#26495a'], ['Travel', '#e65b35'], ['Tickets', '#e4ac54'], ['Daily', '#48a79a']];
const EXAMPLE = 'https://www.google.com/maps/place/Oceanário+de+Lisboa/@38.7635,-9.0937,17z';
// Reads what a link or a typed line gives away by itself: a name, a place, where it came from.
// names: the places this trip already knows. A town found elsewhere in the world comes back as d.place.
const read = async (raw, names) => {
  const text = raw.trim(), d = { name: '', city: '', s: [0, 1, 2], out: false, shut: '' };
  const world = () => Places.load().catch(() => {});
  const found = (p) => { if (p) { d.city = d.found = nameFor(p); d.place = { at: p.at, country: p.country }; } };
  if (!/^https?:/i.test(text)) {
    const safe = (c) => plain(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    d.city = names.find((c) => new RegExp('(^|\\W)' + safe(c) + '(\\W|$)').test(plain(text))) || '';
    d.name = text;
    if (d.city) {
      for (let k = 1; k < text.length; k++) if (new RegExp('^(,?\\s+(in\\s+)?|,\\s*)' + safe(d.city) + '\\s*$').test(plain(text.slice(k)))) { d.name = text.slice(0, k); break; }
    } else {
      const m = text.match(/^(.+)\s+in\s+(.+)$/i) || text.match(/^([^,]+),\s*(.+)$/);
      if (m) { await world(); found(Places.exact(m[2])); if (d.city) d.name = m[1].trim(); }
    }
    d.note = d.city ? 'Sorted into ' + d.city + '. Anything to add?' : 'Where is it?';
    return d;
  }
  const host = (text.match(/^https?:\/\/(?:www\.)?([^/]+)/i) || [])[1] || '';
  const from = /instagram/.test(host) ? 'Instagram' : /tiktok/.test(host) ? 'TikTok' : /google|goo\.gl/.test(host) ? 'Google Maps' : host;
  let u = text; try { u = decodeURIComponent(text); } catch (e) {}
  const place = u.match(/\/place\/([^/@]+)/), pos = readSpot(text);
  if (place) d.name = place[1].replace(/\+/g, ' ');
  if (pos) {
    const best = names.map((c) => [c, dist(pos.at, spot(c))]).sort((a, b) => a[1] - b[1])[0];
    if (best && best[1] <= 60) d.city = best[0]; else { await world(); found(Places.nearest(pos.at)); }
  }
  d.link = text;
  d.note = d.name && d.city ? 'Found on ' + from + ', sorted into ' + d.city + '.' : 'Saved from ' + from + '. ' + (d.name ? 'Where is it?' : 'What is it called, and where is it?');
  return d;
};
const PART = ['morning', 'afternoon', 'evening'];
const FULL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const eur = (n) => '€' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const money = (e) => Math.max(0, Number(e.target.value) || 0);

// ---------- Saved trips: store.js keeps them in one JSON file on the server ----------
const FIELDS = ['title', 'start', 'budget', 'daily', 'stops', 'own', 'rain', 'places', 'carOk'];
const pickTrip = (o) => Object.fromEntries(FIELDS.map((k) => [k, o[k]]));
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, sorted(x[k])])) : x);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const list = (x) => (Array.isArray(x) ? x : []);
// Fills in anything a stored trip lacks, so an older or odd document still opens.
const readTrip = (raw) => {
  const seen = new Set();
  const places = Object.fromEntries(Object.entries((raw && raw.places) || {}).filter(([, p]) => p && list(p.at).length === 2 && p.at.every(Number.isFinite)));
  const stops = list(raw && raw.stops)
    .filter(s => s && typeof s.name === 'string' && (Object.hasOwn(GEO, s.name) || Object.hasOwn(places, s.name))
      && !seen.has(s.name) && seen.add(s.name))
    .map(s => ({
      stay: '', stayOk: false, from: '', ...s, c: Math.abs(parseInt(s.c, 10) || 0) % PAL.length,
      nights: Math.max(1, parseInt(s.nights, 10) || 1), rate: Number(s.rate) || 0, fare: Number(s.fare) || 0,
      plans: list(s.plans).filter(p => p && typeof p.name === 'string').map(p => ({
        ...p, d: Math.max(0, parseInt(p.d, 10) || 0), ...(p.cost != null ? { cost: Math.max(0, Number(p.cost) || 0) } : {})
      }))
    }));
  if (!stops.length) return null;
  return { title: String(raw.title || ''), start: /^\d{4}-\d\d-\d\d$/.test(raw.start) && Number.isFinite(Date.parse(raw.start)) ? raw.start : today(), budget: Number(raw.budget) || 0, daily: Number(raw.daily) || 0, stops, own: raw.own || {}, rain: raw.rain || {}, places, carOk: typeof raw.carOk === 'boolean' ? raw.carOk : null };
};
// A trip can be split into named parts. The first stop of a part carries its name in
// `part`, and the stops after it belong to the same part. A trip without names is one part.
const partsOf = (stops) => {
  const parts = [];
  for (const { part, ...stop } of stops) {
    const named = typeof part === 'string';
    if (named || !parts.length) parts.push({ name: named ? part : null, stops: [] });
    parts.at(-1).stops.push(stop);
  }
  if (parts.length > 1 && parts[0].name === null) parts[0].name = 'Part 1';
  return parts;
};
const joinParts = (parts) => parts.flatMap((p) => p.stops.map((s, i) => (i || p.name === null ? s : { ...s, part: p.name })));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const remember = (id) => { try { localStorage.setItem('trip-planner:last', id); } catch (e) {} };
const remembered = () => { try { return localStorage.getItem('trip-planner:last'); } catch (e) { return null; } };

const VIEWS = ['stops', 'map', 'calendar', 'ideas', 'todo', 'bookings', 'budget'];
const fromHash = () => { const h = location.hash.slice(1).split('/')[0]; return VIEWS.includes(h) ? h : null; };
const localFromHash = stops => {
  if (!location.hash.startsWith('#map/')) return null;
  try {
    const name = decodeURIComponent(location.hash.slice(5));
    return stops.some(s => s.name === name) ? name : null;
  } catch { return null; }
};
const NARROW = matchMedia('(max-width: 860px)');
const FRESH = { panel: '', addAt: null, deleteError: false, deleting: false, linkText: '', draft: null, ideaNote: 'Each idea is sorted to its stop and checked against your dates.', hold: null, slot: null, ideaName: '', planName: '', planDay: '0', editing: null, asking: false };

class App extends Component {
  constructor(props) {
    super(props);
    this.docs = new Map();   // id -> trip, as last known here
    this.queue = new Map();  // id -> trip still to write
    this.past = [];          // for Undo
    this.state = {
      phase: 'loading', slow: false, save: 'saved', undos: 0, trips: [], narrow: NARROW.matches,
      making: false, form: { title: '', start: today(), place: null, budget: '' },
      mode: 'map', local: false, ...FRESH, id: null,
      title: '', start: today(), budget: 0, daily: 0, stops: [], own: {}, rain: {}, places: {}, carOk: null, sel: null,
    };
    if (fromHash()) this.state.mode = fromHash();
  }
  // Every change goes through here, so a change to the trip itself is always queued for saving.
  setState(change) {
    super.setState((prev) => {
      const next = typeof change === 'function' ? change(prev) : change;
      if (!this.quiet && prev.id && FIELDS.some((k) => k in next && next[k] !== prev[k])) {
        const now = Date.now();
        // Typing in one field makes one Undo step, not one per letter.
        const typing = document.activeElement?.matches('input:not([type=date]), textarea');
        const what = typing ? document.activeElement : null;
        if (!this.undoing && !(typing && what === this.lastWhat && now - this.lastAt < 1000)) this.past = [...this.past.slice(-49), { ...pickTrip(prev), sel: prev.sel }];
        this.lastWhat = what; this.lastAt = now;
        const trip = pickTrip({ ...prev, ...next });
        this.docs.set(prev.id, trip); this.queue.set(prev.id, trip);
        clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 500);
        return { ...next, trips: this.titles(), undos: this.past.length, save: 'saving' };
      }
      return next;
    });
  }
  // A change that comes from storage, not from the person.
  adopt(change) { this.quiet = true; try { this.setState(change); } finally { this.quiet = false; } }
  titles() { return [...this.docs].map(([id, t]) => ({ id, title: t.title, start: t.start })).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)); }

  componentDidMount() {
    NARROW.addEventListener('change', () => this.setState({ narrow: NARROW.matches }));
    addEventListener('hashchange', () => {
      const m = fromHash(), sel = localFromHash(this.state.stops);
      if (m) this.setState({ mode: m, local: !!sel, ...(sel && { sel }), panel: '', hold: null, slot: null });
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    addEventListener('pagehide', () => this.flush());
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !e.target.closest('input,textarea,select,dialog') && this.state.id && !this.state.making) {
        e.preventDefault(); this.undo();
      }
    });
    Roads.changed = () => this.adopt({ roads: Roads.version });
    this.connect();
  }
  componentDidUpdate(_, old) {
    const st = this.state;
    const local = st.local && st.mode === 'map';
    if (st.id !== old.id || st.title !== old.title || st.making !== old.making || st.local !== old.local || st.sel !== old.sel || st.mode !== old.mode) {
      document.title = (st.making ? 'New trip' : (local ? st.sel + ' · ' : '') + (st.id && st.title || 'Trip planner')) + ' · Gaia';
    }
    if (st.mode !== old.mode || st.id !== old.id || st.narrow !== old.narrow) {
      document.querySelector('.main')?.scrollTo(0, 0);
      document.querySelector('.tabs [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (st.sel !== old.sel || old.local && !local || (old.mode !== 'stops' && st.mode === 'stops')) {
      document.querySelector('.stop[aria-current=step]')?.scrollIntoView({ block: 'nearest' });
    }
    if (st.id && (old.mode !== st.mode || st.local !== old.local || local && st.sel !== old.sel || old.id !== st.id)) {
      const hash = local ? '#map/' + encodeURIComponent(st.sel) : '#' + st.mode;
      if (location.hash !== hash) {
        if (local && !old.local && old.id === st.id) history.pushState(null, '', hash);
        else history.replaceState(null, '', hash);
      }
    }
  }
  connect() {
    const slow = setTimeout(() => this.setState({ slow: true }), 10000);
    this.col = Store;
    this.col.onSnapshot((snap) => { clearTimeout(slow); this.receive(snap); }, () => { clearTimeout(slow); if (this.state.phase === 'loading') this.setState({ phase: 'error' }); }, () => this.idle());
  }
  // Someone else's changes wait while you are in the middle of something.
  idle() {
    const st = this.state;
    return !document.hidden && st.editing == null && !st.hold && !st.slot && !st.draft && !st.making && !document.activeElement?.matches('input, textarea, select') && !document.querySelector('dialog[open], .leaflet-dragging');
  }
  // Shows a version of the open trip that came from someone else.
  show(t) {
    this.past = [];
    this.adopt((o) => ({ ...t, undos: 0, hold: null, slot: null, editing: null, trips: this.titles(), sel: t.stops.some((s) => s.name === o.sel) ? o.sel : t.stops[0].name }));
  }
  receive(snap) {
    const busy = (id) => (this.state.deleting && this.state.id === id) || this.queue.has(id) || (this.writing && this.writing[0][0] === id);
    const got = new Map();
    snap.docs.forEach((d) => { const t = readTrip(d.data()); if (t) got.set(d.id, t); if (!busy(d.id)) d.accept(t || d.data()); });
    [...this.docs, ...this.queue].forEach(([id, t]) => { if (busy(id)) got.set(id, t); });
    this.docs = got;
    const id = this.state.id;
    if (this.state.phase !== 'ready') {
      const first = [remembered(), ...got.keys()].find((x) => x && got.has(x));
      this.adopt({ phase: 'ready', slow: false });
      if (first) this.openTrip(first, localFromHash(got.get(first).stops));
      if (this.queue.size) this.flush();
    } else if (id && !got.has(id)) {
      const next = this.titles()[0];
      if (next) this.openTrip(next.id); else this.adopt({ id: null, trips: [] });
    } else if (id && !busy(id) && !same(got.get(id), pickTrip(this.state))) {
      this.show(got.get(id));
    } else if (!id && got.size) this.openTrip(this.titles()[0].id);
    else this.adopt({ trips: this.titles() });
  }
  // Writes one trip at a time, newest version only.
  async flush() {
    if (!this.col || this.writing) return;
    clearTimeout(this.timer);
    while (this.queue.size) {
      const [id, trip] = this.queue.entries().next().value;
      this.queue.delete(id); this.writing = [[id, trip]];
      const put = () => this.col.doc(id).set(JSON.parse(JSON.stringify(trip)));
      try {
        this.job = put().catch((e) => { if (e instanceof TypeError) return new Promise((r) => setTimeout(r, 800 + Math.random() * 800)).then(put); throw e; });
        const joined = await this.job, t = joined && !this.queue.has(id) && this.docs.has(id) && readTrip(joined.data());
        if (t) {
          joined.accept(t); this.docs.set(id, t);
          if (this.state.id === id) this.show(t); else this.adopt({ trips: this.titles() });
        }
      } catch (e) {
        this.writing = null;
        if (!this.queue.has(id) && this.docs.has(id)) this.queue.set(id, trip);
        this.setState({ save: 'failed' });
        return;
      }
      this.writing = null;
    }
    this.setState({ save: 'saved' });
  }
  openTrip(id, localCity = null) {
    const t = this.docs.get(id);
    if (!t) return;
    this.past = []; this.lastWhat = null; remember(id);
    const sel = localCity || t.stops[0].name;
    this.adopt({ ...FRESH, ...t, id, sel, local: !!localCity, making: false, undos: 0, trips: this.titles() });
  }
  createTrip(e) {
    e.preventDefault();
    const f = this.state.form;
    if (!f.title.trim() || !f.place) return;
    ADDED = {};
    const id = newId(), city = nameFor(f.place);
    const trip = { title: f.title.trim(), start: f.start || today(), budget: Math.max(0, Number(f.budget) || 0), daily: 60, carOk: null, own: {}, rain: {}, places: GEO[city] ? {} : { [city]: { at: f.place.at, country: f.place.country } }, stops: [{ name: city, nights: 2, c: 0, stay: '', stayOk: false, rate: 0, from: '', fare: 0, plans: [] }] };
    this.docs.set(id, trip); this.queue.set(id, trip);
    this.openTrip(id);
    this.setState({ mode: 'map', form: { title: '', start: today(), place: null, budget: '' }, save: 'saving' });
    this.flush();
  }
  async deleteTrip() {
    const { id, deleting } = this.state;
    if (!id || deleting) return;
    this.setState({ deleting: true, deleteError: false });
    const pending = this.queue.get(id);
    this.queue.delete(id);
    try {
      if (this.writing) await this.job.catch(() => {});
      this.queue.delete(id);
      await this.col.doc(id).delete();
    } catch {
      if (pending || this.state.save === 'failed') this.queue.set(id, this.docs.get(id));
      this.setState({ deleting: false, deleteError: true });
      if (this.queue.size) this.flush();
      return;
    }
    this.docs.delete(id);
    const next = this.titles()[0];
    if (next) this.openTrip(next.id);
    else { this.past = []; this.adopt({ ...FRESH, id: null, trips: [], stops: [], undos: 0 }); }
    if (!this.queue.size && !this.writing) this.setState({ save: 'saved' });
  }
  undo() {
    const was = this.past.pop();
    if (!was) return;
    this.undoing = true;
    try { this.setState({ ...was, hold: null, slot: null, editing: null }); } finally { this.undoing = false; this.lastWhat = ''; }
  }

  edit(name, fn) {
    this.setState((st) => ({ stops: st.stops.map((s) => (s.name === name ? { ...s, ...fn(s) } : s)) }));
  }
  // Hides or shows journeys, and the markers of the named stops.
  setHidden(hide, trips, names = []) {
    this.setState((o) => ({ stops: o.stops.map((s) => {
      const change = Object.fromEntries(trips.filter((t) => t.stop === s.name).map((t) => [t.key, hide ? t.prev : undefined]));
      if (names.includes(s.name)) change.hidden = hide || undefined;
      return { ...s, ...change };
    }) }));
  }
  // fn changes the parts, and gets the position of the part that holds the stop.
  editParts(name, fn, also) {
    this.setState((o) => {
      const parts = partsOf(o.stops);
      fn(parts, parts.findIndex((p) => p.stops.some((s) => s.name === name)));
      return { stops: joinParts(parts.filter((p) => p.stops.length)), ...also };
    });
  }
  // At the edge of its part, a stop moves into the next one. A stop that is a whole part takes the part along.
  move(i, by) {
    const { name } = this.state.stops[i];
    this.editParts(name, (parts, g) => {
      const a = parts[g].stops, k = a.findIndex((s) => s.name === name), next = parts[g + by];
      if (a[k + by]) [a[k], a[k + by]] = [a[k + by], a[k]];
      else if (next && a.length === 1) [parts[g], parts[g + by]] = [next, parts[g]];
      else if (next) next.stops.splice(by < 0 ? next.stops.length : 0, 0, ...a.splice(k, 1));
    });
  }
  // The parts of the trip, and what the part editor can do with each.
  partVals(stops, dates) {
    let from = 0;
    const parts = partsOf(this.state.stops);
    return parts.map((p, g) => {
      const list = stops.slice(from, from += p.stops.length), first = list[0], end = from;
      const swap = (by) => () => this.editParts(first.name, (all, k) => { [all[k], all[k + by]] = [all[k + by], all[k]]; });
      const part = {
        named: p.name !== null, name: p.name || '', label: p.name || 'Untitled part', n: g + 1, count: parts.length, stops: list,
        range: dates(first.a, list.at(-1).b), nightsText: plural(list.reduce((n, s) => n + s.nights, 0), 'night'),
        edit: () => first.pick('part'), isFirst: g === 0, isLast: g === parts.length - 1, up: swap(-1), down: swap(1),
        setName: (e) => { const name = e.target.value; this.editParts(first.name, (all, k) => { all[k].name = name; }); },
        add: () => this.setState({ panel: 'add', addAt: end }),
        // The stops stay, and join the part before, or the one after for the first part.
        remove: () => this.editParts(first.name, (all, k) => {
          if (all.length === 1) all[0].name = null;
          else if (k) { all[k - 1].stops.push(...all[k].stops); all.splice(k, 1); }
          else { all[1].stops.unshift(...all[0].stops); all.splice(0, 1); }
        }, { panel: '' }),
      };
      // One switch for the part's stops and the journeys listed in it. It hides what still shows,
      // and the flight back from a stop in it, which shares a line with the flight there.
      const names = list.map((s) => s.name), trips = list.flatMap((s) => s.trips);
      part.hidden = list.every((s) => s.hidden) && trips.every((t) => t.hidden);
      part.toggleHidden = () => this.setHidden(!part.hidden, [...trips, ...trips.flatMap((t) => t.sameLine.filter((u) => names.includes(u.from)))], names);
      list.forEach((s, i) => {
        s.part = part; s.startsPart = part.named && i === 0;
        s.startPart = () => this.editParts(s.name, (all, k) => {
          if (all[k].name === null) all[k].name = 'Part ' + (k + 1);
          if (i) all.splice(k + 1, 0, { name: 'Part ' + (k + 2), stops: all[k].stops.splice(i) });
        }, { panel: 'part', sel: s.name });
      });
      return part;
    });
  }
  // The whole trip's ideas by stop, plus the ones that would need a detour.
  ideaVals(stops, at) {
    const st = this.state, on = st.stops.map((s) => s.name);
    const all = (c) => [...(IDEAS[c] || []), ...(st.own[c] || [])];
    // Built-in places are only suggested to a trip that comes near them.
    const close = (c) => on.some((a) => km(a, c) <= 1000);
    let total = 0;
    const ideaCols = stops.map((s, n) => {
      const open = (name) => () => this.setState({ mode: 'todo', sel: s.name, editing: null, planDay: '0', planName: '', hold: name, slot: null });
      const loose = this.todoVals(st.stops[n], s, at).ideas.map((i) => ({ name: i.name, note: i.note, why: i.why, act: open(i.name) }));
      const set = s.plans.map((p) => ({ planned: true, name: p.name, why: 'Planned, ' + p.dayText, act: open(null) }));
      total += loose.length + set.length;
      return { name: s.name, bg: s.bg, fg: s.fg, count: set.length + ' of ' + (loose.length + set.length), cards: [...loose, ...set] };
    });
    const offRoute = [...new Set([...Object.keys(IDEAS).filter(close), ...Object.keys(st.own)])].filter((c) => !on.includes(c) && spot(c) && all(c).length).map((c) => {
      const opts = on.map((a, i) => (i < on.length - 1 ? { i: i + 1, extra: km(a, c) + km(c, on[i + 1]) - km(a, on[i + 1]), t: 'Add between ' + a + ' and ' + on[i + 1] } : { i: i + 1, extra: km(a, c), t: 'Add after ' + a }));
      const b = opts.sort((x, y) => x.extra - y.extra)[0];
      total += all(c).length;
      return { name: c, km: b.extra, extra: b.extra < 15 ? 'On your way' : '+' + b.extra + ' km', list: all(c), where: b.t, add: () => this.insertStop(c, b.i) };
    }).sort((x, y) => x.km - y.km);
    const d = st.draft, up = (v) => this.setState((o) => ({ draft: { ...o.draft, ...v } }));
    const known = d && d.city && [...all(d.city), ...((st.stops.find((s) => s.name === d.city) || { plans: [] }).plans)].some((i) => plain(i.name) === plain(d.name.trim()));
    const tone = (label, on, flip) => ({ label, on, flip });
    const others = [...new Set([...Object.keys(st.places), ...Object.keys(GEO).filter(close)])].filter((c) => !on.includes(c)).sort();
    const show = async (raw) => {
      const id = st.id; this.setState({ ideaNote: 'Reading it' });
      const draft = await read(raw, [...on, ...others]);
      if (this.state.id === id) this.setState({ draft, linkText: '', ideaNote: FRESH.ideaNote });
    };
    return {
      ideaCols, offRoute, hasOff: offRoute.length > 0, ideasHead: plural(total, 'idea') + ', ' + stops.reduce((n, q) => n + q.plans.length, 0) + ' planned',
      linkText: st.linkText, setLinkText: (e) => this.setState({ linkText: e.target.value }),
      readLink: (e) => { e.preventDefault(); if (st.linkText.trim()) show(st.linkText); }, tryLink: close('Lisbon') && (() => show(EXAMPLE)), ideaHint: st.narrow ? 'Paste a link or idea' : 'Paste a link, or type something like “Museum in ' + on[0] + '”',
      noDraft: !d, hasDraft: !!d, ideaNote: st.ideaNote, dropDraft: () => this.setState({ draft: null }),
      draft: d ? {
        name: d.name, city: d.city, shut: d.shut, note: known ? 'You already have this one in ' + d.city + '.' : d.note,
        bad: !d.name.trim() || !d.city || !d.s.length || !!known,
        setName: (e) => up({ name: e.target.value }), setCity: (e) => up({ city: e.target.value }), setShut: (e) => up({ shut: e.target.value }),
        cities: [...on.map((name) => ({ name, label: name })), ...[...new Set([...others, ...(d.found ? [d.found] : [])])].filter((c) => !on.includes(c)).map((name) => ({ name, label: name + ' (off route)' }))],
        toggles: [...['Morning', 'Afternoon', 'Evening'].map((t, k) => tone(t, d.s.includes(k), () => up({ s: d.s.includes(k) ? d.s.filter((x) => x !== k) : [...d.s, k].sort() }))), tone('Outdoors', d.out, () => up({ out: !d.out }))],
      } : { name: '', city: '', shut: '', note: '', cities: [], toggles: [], bad: true },
      saveDraft: (e) => {
        e.preventDefault(); if (!d || !d.name.trim() || !d.city || !d.s.length || known) return;
        const idea = { name: d.name.trim(), own: true, area: '', h: 2, s: d.s, out: d.out, ...(d.shut !== '' ? { shut: [Number(d.shut)] } : {}), ...(d.link ? { link: d.link } : {}) };
        this.setState((o) => ({ draft: null, places: d.place && d.found === d.city && !spot(d.city) ? { ...o.places, [d.city]: d.place } : o.places, ideaNote: 'Saved “' + idea.name + '” to ' + d.city + '.', own: { ...o.own, [d.city]: [...(o.own[d.city] || []), idea] } }));
      },
    };
  }
  // place: what the search found, for somewhere this trip doesn't know yet.
  insertStop(name, i, nights = 1, place = null) {
    this.setState((o) => {
      if (o.stops.some((s) => s.name === name)) return {};
      const used = o.stops.map((s) => s.c); let c = PAL.findIndex((_, k) => !used.includes(k)); if (c < 0) c = o.stops.length % PAL.length;
      const a = o.stops.slice(); a.splice(i, 0, { name, nights, c, stay: '', stayOk: false, rate: 0, from: '', fare: 0, plans: [] });
      return { stops: a, sel: name, panel: '', addAt: null, planName: '', planDay: '0', hold: null, slot: null, editing: null, ...(place && !spot(name) ? { places: { ...o.places, [name]: { at: place.at, country: place.country } } } : {}) };
    });
  }
  // Works out which parts of which days suit an idea, and says why the others don't.
  todoVals(stop, cur, at) {
    const st = this.state, city = stop.name, last = stop.nights;
    const catalog = [...(IDEAS[city] || []), ...(st.own[city] || [])];
    const info = (name) => catalog.find((i) => i.name === name) || { name, area: '', h: 2, s: [0, 1, 2] };
    const wday = (d) => at(cur.a + d).getUTCDay();
    const label = (d) => WD[wday(d)] + ' ' + at(cur.a + d).getUTCDate();
    const rainKey = (d) => city + '-' + (cur.a + d) + '-' + st.start;
    const open = (d, s) => (d > 0 || s > 0) && (d < last || s === 0);
    const lay = (plans) => {
      const map = {};
      const put = (p, d, s) => { (map[d + '-' + s] = map[d + '-' + s] || []).push(p); };
      const late = [];
      plans.forEach((p) => {
        const d = Math.min(p.d, last);
        if (p.s === undefined) { late.push([p, d]); return; }
        const s = open(d, p.s) ? p.s : d === last ? 0 : 1;
        put(p, d, s); if (info(p.name).long && open(d, 1) && s === 0) put(p, d, 1);
      });
      late.forEach(([p, d]) => { const f = [0, 1, 2].find((s) => open(d, s) && !map[d + '-' + s]); put(p, d, f === undefined ? (d === last ? 0 : 2) : f); });
      return map;
    };
    const fit = (i, d, s, map) => {
      const no = (why) => ({ ok: false, why });
      if (!open(d, s)) return no('You are travelling');
      const other = (k) => (map[k] || []).find((p) => p.name !== i.name);
      const taken = other(d + '-' + s);
      if (taken) return no(taken.name + ' is here');
      const date = at(cur.a + d);
      if (i.dates && !i.dates.includes(date.toISOString().slice(0, 10))) return no('Only on ' + i.dates.map((x) => Number(x.slice(8)) + ' ' + MO[Number(x.slice(5, 7)) - 1]).join(' or '));
      if (i.shut && i.shut.includes(wday(d))) return no('Closed on ' + FULL[wday(d)]);
      if (i.only && !i.only.includes(wday(d))) return no('Only on ' + i.only.map((x) => FULL[x]).join(' and '));
      if (!i.s.includes(s)) return no(i.long ? 'Needs an early start' : i.s.length === 1 && i.s[0] === 2 ? 'Best in the evening' : i.s.length === 1 ? 'Best in the ' + PART[i.s[0]] : 'Not in the ' + PART[s]);
      if (i.long && (!open(d, 1) || other(d + '-1'))) return no('Needs the whole day');
      if (i.out && st.rain[rainKey(d)]) return no('Outdoors, and rain is due');
      let near = null;
      if (i.area) [0, 1, 2].forEach((k) => (map[d + '-' + k] || []).forEach((p) => { if (p.name !== i.name && info(p.name).area === i.area) near = p.name; }));
      return { ok: true, near, why: near ? 'Close to ' + near : '' };
    };
    const loose0 = catalog.some((i) => !stop.plans.some((p) => p.name === i.name));
    const slots = [];
    for (let d = 0; d <= last; d++) for (let s = 0; s < 3; s++) if (open(d, s)) slots.push([d, s]);
    const chances = (i, map) => slots.filter(([d, s]) => fit(i, d, s, map).ok);
    const toPlan = (i, d, s) => ({ d, s, name: i.name, ...(i.cost ? { cost: i.cost } : {}), ...(i.tix ? { ok: false } : {}) });
    const save = (plans, extra) => this.setState((o) => ({ hold: null, slot: null, ...extra, stops: o.stops.map((q) => (q.name === city ? { ...q, plans } : q)) }));
    const place = (name, d, s) => {
      const old = stop.plans.find((p) => p.name === name);
      save(old ? stop.plans.map((p) => (p === old ? { ...p, d, s } : p)) : [...stop.plans, toPlan(info(name), d, s)]);
    };

    const map = lay(stop.plans);
    const held = st.hold && info(st.hold), heldPlan = st.hold && stop.plans.find((p) => p.name === st.hold);
    const free = slots.filter(([d, s]) => !map[d + '-' + s]);
    const pickd = st.slot && free.find(([d, s]) => d + '-' + s === st.slot);

    const dayRows = Array.from({ length: last + 1 }, (_, d) => {
      const wet = !!st.rain[rainKey(d)], cells = [];
      for (let s = 0; s < 3; s++) {
        const key = d + '-' + s, here = map[key], base = { span: 1, off: false, act: null };
        if (!open(d, s)) {
          const lead = d === 0 && s === 0, next = st.stops[st.stops.indexOf(stop) + 1];
          if (d === last && s === 2) continue;
          cells.push({ ...base, kind: 'travel', off: true, span: d === last ? 2 : 1, title: lead ? 'Arriving' : next ? 'On to ' + next.name : 'Heading home', sub: lead ? cur.leg : '' });
          continue;
        }
        if (here) {
          const p = here[0], i = info(p.name), span = i.long && s === 0 && (map[d + '-1'] || []).includes(p) ? 2 : 1;
          const bad = wet && i.out, me = st.hold === p.name;
          const f = held && !me ? fit(held, d, s, map) : null;
          const names = here.map((q) => q.name).join(', ');
          const lock = p.ok === true;
          cells.push({ ...base, kind: 'plan', selected: me, span, title: names, off: lock || !!f,
            sub: bad ? (lock ? 'Rain due, ticket is fixed' : 'Rain due, select to move') : lock ? 'Booked, fixed' : p.ok === false ? 'Ticket to book' : i.area || (i.h + ' h'),
            act: () => this.setState({ hold: me ? null : p.name, slot: null }) });
          if (span === 2) s = 1;
          continue;
        }
        if (held) {
          const f = fit(held, d, s, map);
          cells.push(f.ok
            ? { ...base, kind: 'fit', title: 'Put it here', sub: f.why, act: () => place(held.name, d, s) }
            : { ...base, kind: 'blocked', title: '', sub: f.why, off: true });
          continue;
        }
        const n = catalog.filter((i) => !stop.plans.some((p) => p.name === i.name) && fit(i, d, s, map).ok).length, on = pickd && st.slot === key;
        cells.push({ ...base, kind: 'free', selected: !!on, w: 600, title: 'Free', sub: n ? plural(n, 'idea') + (n === 1 ? ' fits' : ' fit') : loose0 ? 'No idea fits' : 'Nothing planned', act: () => this.setState({ slot: on ? null : key, hold: null }) });
      }
      return { label: label(d), cells, rain: wet, rainLabel: 'Rain on ' + label(d),
        toggleRain: () => this.setState((o) => ({ hold: null, rain: { ...o.rain, [rainKey(d)]: !wet } })) };
    });

    const loose = catalog.filter((i) => !stop.plans.some((p) => p.name === i.name)).map((i) => {
      const c = chances(i, map), on = st.hold === i.name;
      const lastOne = c.length === 1 ? 'Only ' + WD[wday(c[0][0])] + ' ' + PART[c[0][1]] : '';
      let why, rank, good = c.length > 0;
      if (pickd) {
        const f = fit(i, pickd[0], pickd[1], map);
        good = f.ok; why = f.ok ? (lastOne ? 'Last chance' : f.why || 'Fits') : f.why;
        rank = f.ok ? c.length - (f.near ? 5 : 0) - (lastOne ? 20 : 0) : 100;
      } else {
        const reason = () => { const a = free.map(([d, s]) => fit(i, d, s, map).why); return a[0] ? a.sort((x, y) => a.filter((z) => z === y).length - a.filter((z) => z === x).length)[0] : 'No time left'; };
        why = lastOne || (good ? 'Fits ' + c.length + ' times' : reason()); rank = good ? c.length : 100;
      }
      return { name: i.name, note: i.note || '', on, rank, why, off: !good, price: i.cost ? eur(i.cost) : i.own ? '' : 'Free',
        meta: [i.area, i.h ? i.h + ' h' : '', i.out ? 'outdoors' : ''].filter(Boolean).map((x) => ' · ' + x).join(''),
        act: () => (pickd ? place(i.name, pickd[0], pickd[1]) : this.setState({ hold: on ? null : i.name, slot: null })) };
    }).sort((x, y) => x.rank - y.rank);

    const fill = () => {
      let plans = stop.plans.slice(), going = true;
      while (going) {
        const m = lay(plans);
        const roomy = (d) => slots.filter(([e]) => e === d).length < 3 || slots.filter(([e, s]) => e === d && m[e + '-' + s]).length < 2;
        const c = catalog.filter((i) => !plans.some((p) => p.name === i.name))
          .map((i) => ({ i, at: chances(i, m).filter(([d]) => roomy(d) && !(i.long && slots.some(([e, s]) => e === d && m[e + '-' + s]))) }))
          .filter((x) => x.at.length).sort((x, y) => x.at.length - y.at.length)[0];
        if (!c) { going = false; break; }
        const best = c.at.find(([d, s]) => fit(c.i, d, s, m).near) || c.at[0];
        plans = [...plans, toPlan(c.i, best[0], best[1])];
      }
      return plans;
    };
    const filled = st.mode === 'ideas' ? stop.plans : fill();
    return {
      dayRows, ideas: loose, todoTitle: 'Things to do in ' + city,
      todoHint: held ? 'Green is when it works. The other slots say why not.' : pickd ? 'Pick an idea to put it there.' : 'Pick a free slot to see what fits, or an idea to see when it works.',
      ideasTitle: held ? held.name : pickd ? 'For ' + label(pickd[0]) + ', ' + PART[pickd[1]] : loose.length ? 'Ideas, tightest fit first' : catalog.length ? 'Every idea has a place' : 'No ideas yet',
      holding: !!(held || pickd), movingPlan: !!heldPlan,
      heldLink: held && /^https:\/\//i.test(held.link || '') ? held.link : '',
      ownIdea: !!(held && held.own && !heldPlan),
      dropIdea: () => this.setState((o) => ({ hold: null, own: { ...o.own, [city]: (o.own[city] || []).filter((i) => i.name !== held.name) } })),
      cancelPick: () => this.setState({ hold: null, slot: null }),
      unplan: () => heldPlan && save(stop.plans.filter((p) => p !== heldPlan), catalog.some((i) => i.name === heldPlan.name) ? {} : { own: { ...st.own, [city]: [...(st.own[city] || []), { ...info(heldPlan.name), own: true }] } }),
      fillGaps: () => save(filled), noFill: filled.length === stop.plans.length,
      ideaName: st.ideaName, setIdeaName: (e) => this.setState({ ideaName: e.target.value }),
      addIdea: (e) => {
        e.preventDefault(); const name = st.ideaName.trim();
        if (!name || catalog.some((i) => i.name === name) || stop.plans.some((p) => p.name === name)) return;
        this.setState((o) => ({ ideaName: '', own: { ...o.own, [city]: [...(o.own[city] || []), { name, own: true, area: '', h: 2, s: [0, 1, 2] }] } }));
      },
    };
  }
  // The trip menu, undo, the save note and the editor for one plan.
  tripVals(cur) {
    const st = this.state, open = cur.plans.find((p) => p.k === st.editing);
    const change = (fn) => this.edit(cur.name, (o) => ({ plans: o.plans.map((p, j) => (j === st.editing ? fn(p) : p)) }));
    return {
      title: st.title, setTitle: (e) => this.setState({ title: e.target.value }),
      trips: st.trips, tripId: st.id, pickTrip: (id) => id === st.id ? this.setState({ panel: '' }) : this.openTrip(id),
      newTrip: () => this.setState({ making: true, panel: '', asking: false }),
      asking: st.asking, ask: () => this.setState({ asking: true }), keep: () => this.setState({ asking: false }), deleteTrip: () => this.deleteTrip(),
      canUndo: st.undos > 0, undo: () => this.undo(),
      saveText: { saved: 'Saved', saving: 'Saving', failed: 'Not saved. Try again' }[st.save], saveBad: st.save === 'failed',
      retry: () => { if (st.save === 'failed') this.flush(); },
      plan: open && {
        ...open, ticket: open.ok !== undefined,
        setDay: (e) => { const d = Number(e.target.value); change((p) => ({ ...p, d })); },
        setCost: (e) => { const cost = money(e); change((p) => ({ ...p, cost })); },
        flipTicket: () => change((p) => { const { ok, ...rest } = p; return ok === undefined ? { ...rest, ok: false } : rest; }),
        remove: () => { const k = st.editing; this.setState({ editing: null, hold: null }); this.edit(cur.name, (o) => ({ plans: o.plans.filter((_, j) => j !== k) })); },
      },
      editPlan: (k) => () => this.setState({ editing: st.editing === k ? null : k }),
    };
  }
  renderVals() {
    const st = this.state;
    const mode = st.mode === 'stops' && !st.narrow ? 'map' : st.mode;
    const t0 = Date.parse(st.start + 'T00:00:00Z');
    const at = (i) => new Date(t0 + i * DAY);
    const dm = (d) => d.getUTCDate() + ' ' + MO[d.getUTCMonth()];
    const range = (a, b) => (a.getUTCMonth() === b.getUTCMonth() ? a.getUTCDate() + '–' + dm(b) : dm(a) + '–' + dm(b));
    const nights = st.stops.reduce((n, s) => n + s.nights, 0);
    const N = nights + 1;
    const pc = (v) => v.toFixed(3) + '%';
    const item = (text, done, toggle) => ({ text, done, toggle, status: done ? 'Booked' : 'To book' });
    let day = 0, all = 0, done = 0;
    // There is one car, so all drives are booked or none are. Older trips kept this per drive.
    const legOf = (s, i) => (s.way && s.way[i ? st.stops[i - 1].name : 'home']) || (i ? LEGS[st.stops[i - 1].name + '>' + s.name] || '' : 'Flight from home');
    const drives = st.stops.filter((s, i) => transport(legOf(s, i)) === 'car');
    const carOk = st.carOk ?? (drives.length > 0 && drives.every((s) => s.from === (st.stops[st.stops.indexOf(s) - 1]?.name || 'home')));
    const toggleCar = () => this.setState({ carOk: !carOk });
    const stops = st.stops.map((s, i) => {
      const a = day, b = day + s.nights; day = b;
      const prev = i ? st.stops[i - 1].name : 'home';
      const road = i ? Roads.get('car', spot(prev), spot(s.name)) : null;
      const guess = i ? LEGS[prev + '>' + s.name] || (road ? road.km + ' km, ' + roadTime(road.h) : km(prev, s.name) + ' km') : 'Flight from home';
      const way = (s.way && s.way[prev]) || '', leg = way || guess;
      const type = transport(leg), byCar = type === 'car', tOk = byCar ? carOk : s.from === prev;
      const toggleTravel = byCar ? toggleCar : () => this.edit(s.name, () => ({ from: tOk ? '' : prev }));
      const land = (type === 'plane' && s.land && s.land[prev] !== s.name && spot(s.land[prev]) && s.land[prev]) || '';
      // Each journey is an entry of its own. A flight that lands elsewhere is followed by a drive.
      const trip = (key, type, from, to, text, booked) => ({
        id: s.name + (key === 'driveHidden' ? ' drive' : ''), stop: s.name, key, prev, from, to, type, text, booked, onMap: i > 0, hidden: s[key] === prev,
        title: from === 'home' ? 'Travel to ' + to : from + ' to ' + to,
      });
      const trips = [trip('wayHidden', type, prev, land || s.name, land ? leg.replace(/,?\s*then drive$/i, '') : leg, tOk)];
      if (land) {
        const drive = Roads.get('car', spot(land), spot(s.name));
        trips.push(trip('driveHidden', 'car', land, s.name, drive ? drive.km + ' km, ' + roadTime(drive.h) : 'Drive, ' + km(land, s.name) + ' km', carOk));
      }
      const travelItems = byCar ? [] : [item(trips[0].text, tOk, toggleTravel)];
      const stayItems = [item(s.stay || 'No stay yet', s.stayOk, () => this.edit(s.name, (o) => ({ stayOk: !o.stayOk })))];
      const flip = (k) => () => this.edit(s.name, (o) => ({ plans: o.plans.map((p, j) => (j === k ? { ...p, ok: !p.ok } : p)) }));
      const ticketItems = s.plans.map((p, k) => (p.ok === undefined ? null : item(p.name, p.ok, flip(k)))).filter(Boolean);
      const items = [...travelItems, ...stayItems, ...ticketItems];
      const left = items.filter((q) => !q.done).length;
      all += items.length; done += items.length - left;
      const costs = [s.rate * s.nights, s.fare, s.plans.reduce((n, p) => n + (p.cost || 0), 0), st.daily * s.nights];
      const sel = st.sel === s.name;
      const plans = s.plans.map((p, k) => { const d = Math.min(p.d, s.nights), dt = at(a + d); return { k, cost: p.cost || 0, day: String(d), name: p.name, ok: p.ok, abs: a + d, s: p.s === undefined ? 3 : p.s, dayText: WD[dt.getUTCDay()] + ' ' + dt.getUTCDate() }; }).sort((p, q) => p.abs - q.abs || p.s - q.s);
      return {
        name: s.name, n: i + 1, a, b, leg, tOk, sel, plans, nights: s.nights, costs,
        // land is where a flight lands, when that isn't this stop.
        trips, byCar, toggleTravel, land,
        landings: i && type === 'plane' ? [...new Set([...st.stops.map((q) => q.name), ...Object.values(s.land || {})])].filter((n) => n && n !== prev && n !== s.name && spot(n)) : [],
        setLand: (e) => { const t = e.target.value; this.edit(s.name, (o) => ({ land: { ...o.land, [prev]: t } })); },
        at: spot(s.name), bg: PAL[s.c], fg: '#fff',
        locations: list(s.locations),
        setLocations: locations => this.edit(s.name, () => ({ locations })),
        openMap: () => this.setState({ local: true, mode: 'map', sel: s.name, panel: '', editing: null, planDay: '0', planName: '', hold: null, slot: null }),
        country: st.places[s.name]?.country || HOME.find((p) => p.name === s.name)?.country || '',
        range: range(at(a), at(b)), nightsText: plural(s.nights, 'night'),
        stay: s.stay, rate: s.rate, fare: s.fare, way, guess,
        setStay: (e) => { const t = e.target.value; this.edit(s.name, () => ({ stay: t })); },
        setRate: (e) => { const n = money(e); this.edit(s.name, () => ({ rate: n })); },
        setFare: (e) => { const n = money(e); this.edit(s.name, () => ({ fare: n })); },
        setWay: (e) => { const t = e.target.value; this.edit(s.name, (o) => ({ way: { ...o.way, [prev]: t } })); },
        left: pc(((a + 0.5) / N) * 100), width: pc((s.nights / N) * 100),
        travelItems, stayItems, ticketItems,
        cStay: eur(costs[0]), cTravel: eur(costs[1]), cTickets: eur(costs[2]), cDaily: eur(costs[3]), cTotal: eur(costs.reduce((p, q) => p + q, 0)),
        dayOptions: Array.from({ length: s.nights + 1 }, (_, d) => ({ v: String(d), t: WD[at(a + d).getUTCDay()] + ' ' + at(a + d).getUTCDate() })),
        isFirst: i === 0, isLast: i === st.stops.length - 1, minNights: s.nights <= 1,
        pick: (panel = '') => this.setState({ panel: typeof panel === 'string' ? panel : '', sel: s.name, planName: '', planDay: '0', editing: null, hold: null, slot: null }),
        less: () => {
          this.edit(s.name, (o) => ({ nights: Math.max(1, o.nights - 1) }));
          this.setState({ planDay: String(Math.min(Number(st.planDay), s.nights - 1)), hold: null, slot: null });
        },
        more: () => this.edit(s.name, (o) => ({ nights: o.nights + 1 })),
        hidden: !!s.hidden, toggleHidden: () => this.edit(s.name, (o) => ({ hidden: o.hidden ? undefined : true })),
        up: () => this.move(i, -1), down: () => this.move(i, 1),
        remove: () => this.setState((o) => { const r = joinParts(partsOf(o.stops).map((p) => ({ ...p, stops: p.stops.filter((q) => q.name !== s.name) }))); return { panel: '', planName: '', planDay: '0', hold: null, slot: null, editing: null, stops: r, sel: r[Math.min(i, r.length - 1)].name }; }),
      };
    });
    // Flights there and back are one line on the map, so they are hidden and shown together.
    const trips = stops.flatMap((s) => s.trips), ends = (t) => [t.from, t.to].sort().join('>');
    trips.forEach((t) => {
      t.sameLine = t.type === 'plane' ? trips.filter((u) => u !== t && u.type === 'plane' && ends(u) === ends(t)) : [];
      t.toggleHidden = () => this.setHidden(!t.hidden, [t, ...t.sameLine]);
    });
    const cars = trips.filter((t) => t.type === 'car').length;
    if (cars) { all++; if (carOk) done++; }
    const sums = [0, 1, 2, 3].map((k) => stops.reduce((n, s) => n + s.costs[k], 0));
    const total = sums.reduce((p, q) => p + q, 0);
    const top = Math.max(1, ...stops.map((s) => s.costs.reduce((p, q) => p + q, 0)));
    stops.forEach((s) => { s.split = s.costs.map((c, k) => ({ color: CAT[k][1], pct: pc((c / top) * 98) })); });
    const cur = stops.find((s) => s.sel) || stops[0];
    const parts = this.partVals(stops, (a, b) => range(at(a), at(b)));

    const lead = (at(0).getUTCDay() + 6) % 7;
    const weeks = [];
    if (mode === 'calendar') for (let w = -lead; w < N; w += 7) {
      weeks.push({
        days: Array.from({ length: 7 }, (_, k) => {
          const i = w + k, d = at(i), inTrip = i >= 0 && i < N;
          const items = [];
          stops.forEach((s) => { if (s.a === i) items.push({ travel: true, pending: !s.tOk, text: s.leg }); });
          if (inTrip) stops.forEach((s) => s.plans.forEach((p) => { if (p.abs === i) items.push({ pending: p.ok === false, text: p.name }); }));
          return { inTrip, full: WD[d.getUTCDay()] + ' ' + dm(d), city: stops.find((s) => s.a <= i && (i < s.b || (i === nights && s.isLast))), label: d.getUTCDate() === 1 || i === -lead ? dm(d) : String(d.getUTCDate()), items };
        }),
        bars: stops.map((s) => {
          const l = Math.max(s.a + 0.5, w), r = Math.min(s.b + 0.5, w + 7);
          if (r <= l) return null;
          const L = l > w || s.a + 0.5 === w ? '6px' : '0', R = r < w + 7 ? '6px' : '0';
          return { name: s.name, bg: s.bg, pick: s.pick, left: pc(((l - w) / 7) * 100), width: pc(((r - l) / 7) * 100), radius: L + ' ' + R + ' ' + R + ' ' + L };
        }).filter(Boolean),
      });
    }
    const A = at(0), Z = at(nights);
    const firstMonth = MONTHS[A.getUTCMonth()], lastMonth = MONTHS[Z.getUTCMonth()];
    const calTitle = (A.getUTCFullYear() !== Z.getUTCFullYear()
      ? firstMonth + ' ' + A.getUTCFullYear() + ' – ' + lastMonth
      : firstMonth === lastMonth ? firstMonth : firstMonth + ' – ' + lastMonth) + ' ' + Z.getUTCFullYear();
    const left = st.budget - total, todo = all - done;
    const go = (mode) => () => this.setState({ mode, local: false, panel: '', hold: null, slot: null });
    const panel = (name = '') => () => this.setState({ panel: name, addAt: null, asking: false, deleteError: false });
    const span = (A.getUTCFullYear() === Z.getUTCFullYear() ? range(A, Z)
      : dm(A) + ' ' + A.getUTCFullYear() + ' – ' + dm(Z)) + ' ' + Z.getUTCFullYear();
    return {
      stops, parts, car: cars ? { ...item('Rental car', carOk, toggleCar), drives: plural(cars, 'drive') } : null, roadsFailed: Roads.failed.size > 0, cur, weeks, calTitle, span, done, all, todo, total, go,
      panel: st.panel, show: panel, close: panel(), deleting: st.deleting, deleteError: st.deleteError, narrow: st.narrow,
      start: st.start, setStart: (e) => { if (e.target.value) this.setState({ start: e.target.value }); },
      nightsText: plural(nights, 'night'), onlyOne: st.stops.length < 2,
      mode, ...this.tripVals(cur),
      local: !!st.local && mode === 'map',
      localIdeas: st.local ? [...list(IDEAS[cur.name]), ...list(st.own[cur.name])] : [],
      modes: [...(st.narrow ? [['stops', 'Stops']] : []), ['map', 'Map'], ['calendar', 'Calendar'], ['ideas', 'Ideas'], ['todo', 'Things to do'], ['bookings', 'Bookings'], ['budget', 'Budget']].map(([id, label]) => ({ id, label, on: mode === id, pick: go(id) })),
      ...(mode === 'todo' ? this.todoVals(st.stops[cur.n - 1], cur, at) : {}),
      ...(mode === 'ideas' ? this.ideaVals(stops, at) : {}),
      goBookings: go('bookings'), goBudget: go('budget'),
      openText: todo ? todo + ' still to book' : 'Everything booked', doneText: done + ' of ' + all + ' booked',
      stripCols: 'repeat(' + N + ', minmax(0, 1fr))',
      days: Array.from({ length: N }, (_, i) => ({ wd: WD[at(i).getUTCDay()], full: WD[at(i).getUTCDay()] + ' ' + dm(at(i)), num: at(i).getUTCDate() })),
      totalText: eur(total), budget: st.budget, daily: st.daily, setDaily: (e) => this.setState({ daily: money(e) }), setBudget: (e) => this.setState({ budget: money(e) }),
      leftText: !st.budget ? 'No budget set' : left >= 0 ? eur(left) + ' left' : eur(-left) + ' over budget',
      cats: CAT.map(([name, color], k) => ({ name, color, sum: eur(sums[k]), pct: pc((sums[k] / Math.max(st.budget, total, 1)) * 100) })),
      taken: st.stops.map((s) => s.name), addStop: (p) => this.insertStop(nameFor(p), st.addAt ?? st.stops.length, 2, p), addingTo: st.addAt !== null,
      planName: st.planName, setPlanName: (e) => this.setState({ planName: e.target.value }),
      planDay: st.planDay, setPlanDay: (e) => this.setState({ planDay: e.target.value }),
      addPlan: (e) => {
        e.preventDefault(); const name = st.planName.trim();
        if (!name || st.stops.find((s) => s.name === st.sel).plans.some((p) => p.name === name)) return;
        this.edit(st.sel, (o) => ({ plans: [...o.plans, { d: Number(st.planDay), name }] }));
        this.setState({ planName: '' });
      },
    };
  }

  render() {
    const st = this.state;
    if (st.phase === 'loading') return html`<div class="tp blank"><p role="status">${st.slow ? 'Your trips can’t be reached yet. Still trying.' : 'Opening your trips'}</p></div>`;
    if (st.phase === 'error') return html`<div class="tp blank"><p role="alert">Your saved trips couldn’t be opened. Check that the planner is still running, then reload the page.</p></div>`;
    if (!st.id || st.making) return newTripView(this);
    ADDED = st.places;
    return view(this.renderVals());
  }
}

const root = document.getElementById('app'); root.textContent = '';
render(html`<${App} />`, root);
