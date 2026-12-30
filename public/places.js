// Places anywhere in the world: search, nearest town, route coordinates, and the search box.
// cities-large.txt and cities-small.txt hold name, country, latitude, longitude (and US state), most people first.
// Town data: GeoNames, CC BY 4.0. Outlines: Natural Earth, public domain.
const plain = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/['’‘]/g, '');
const dist = (p, q) => {
  const r = Math.PI / 180;
  const h = Math.sin(((q[1] - p[1]) * r) / 2) ** 2 + Math.cos(p[1] * r) * Math.cos(q[1] * r) * Math.sin(((q[0] - p[0]) * r) / 2) ** 2;
  return Math.round((12742 * Math.asin(Math.sqrt(h))) / 10) * 10;
};
let regions = null; try { regions = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
const countryNames = new Map();
const country = (code) => {
  if (!countryNames.has(code)) {
    try { countryNames.set(code, regions?.of(code) || code); }
    catch { countryNames.set(code, code); }
  }
  return countryNames.get(code);
};

// The built-in places keep their own names, so their ideas still find them.
const HOME = Object.keys(GEO).map((name) => ({ name, key: plain(name), at: GEO[name], country: name === 'Porto' || name === 'Lisbon' || name === 'Faro' ? 'Portugal' : 'Spain', home: true }));
const twin = (p) => HOME.find((h) => dist(h.at, p.at) <= 10 && h.key.slice(0, 4) === p.key.slice(0, 4));

// The places a trip added itself, name -> { at, country }. The app sets this before it draws.
let ADDED = {};
const spot = (name) => (ADDED[name] && ADDED[name].at) || GEO[name];
const km = (a, b) => dist(spot(a), spot(b));
// The name a place gets in a trip: its own, or with its country or state when another place already has that name.
const nameFor = (p) => {
  const t = twin(p); if (t) return t.name;
  const free = (n) => !spot(n) || dist(spot(n), p.at) <= 10;
  const tries = [p.name, ...(p.state ? [p.name + ', ' + p.state] : []), p.name + ', ' + p.country];
  let n = tries.find(free);
  for (let i = 2; !n; i++) if (free(p.name + ' ' + i)) n = p.name + ' ' + i;
  return n;
};

const Places = {
  all: [], job: null,
  load() {
    const read = async (file) => {
      const r = await fetch(file); if (!r.ok) throw new Error(file);
      return (await r.text()).split('\n').map((l) => { const [name, code, lat, lon, state] = l.split('\t'); return { name, key: plain(name), at: [Number(lon), Number(lat)], country: country(code), state }; });
    };
    if (!this.job) this.job = Promise.all([read('./cities-large.txt'), read('./cities-small.txt')]).then(([a, b]) => { this.all = [...a, ...b]; }).catch((e) => { this.job = null; throw e; });
    return this.job;
  },
  // Exact names first, then names that start with the text, then a later word that does. Bigger towns lead in each.
  search(text) {
    const [q, ...more] = plain(text).split(',').map((x) => x.trim()), where = more.join(' ');
    if (q.length < 2) return [];
    const rank = [[], [], []];
    for (const group of [HOME, this.all]) for (const p of group) {
      const k = p.key === q ? 0 : p.key.startsWith(q) ? 1 : p.key.includes(' ' + q) || p.key.includes('-' + q) ? 2 : -1;
      if (k < 0 || rank[k].length >= 8) continue;
      if (where && !plain(p.country).startsWith(where) && plain(p.state || '') !== where) continue;
      if (!p.home && twin(p)) { const t = twin(p); if (!rank.some((r) => r.includes(t))) rank[k].push(t); continue; }
      rank[k].push(p);
    }
    return rank.flat().slice(0, 7);
  },
  exact(text) { const p = this.search(text)[0]; return p && p.key === plain(text).split(',')[0].trim() ? p : null; },
  // The biggest town within 15 km, else the closest within 60.
  nearest(at) {
    let best = null, far = 61;
    for (const p of this.all) {
      if (Math.abs(p.at[1] - at[1]) > 0.6) continue;
      const d = dist(p.at, at); if (d <= 10) return p; if (d < far) { far = d; best = p; }
    }
    return best;
  },
};

// Reads a position, and a name if there is one, out of a Google Maps link or typed coordinates.
const readSpot = (text) => {
  let u = text.trim(); try { u = decodeURIComponent(u); } catch (e) {}
  const m = u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || u.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/) || u.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || u.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/);
  if (!m || Math.abs(m[1]) > 90 || Math.abs(m[2]) > 180) return null;
  const n = u.match(/\/place\/([^/@]+)/);
  return { at: [Number(m[2]), Number(m[1])], name: n ? n[1].replace(/\+/g, ' ').trim() : '' };
};

// Leaflet accepts longitudes outside ±180°. Split at the widest gap so
// crossing the date line stays continuous, including when fitting the route.
const routeCoordinates = (stops) => {
  const longitudes = stops.map(s => s.at[0]).sort((a,b) => a-b);
  let start = longitudes[0], gap = start + 360 - longitudes.at(-1);
  for (let i=1; i<longitudes.length; i++) {
    const space = longitudes[i] - longitudes[i-1];
    if (space > gap) { start = longitudes[i]; gap = space; }
  }
  return stops.map(({at:[lng,lat]}) => [Math.max(-85, Math.min(85,lat)), lng < start ? lng + 360 : lng]);
};

// ---------- The search box ----------
class PlaceSearch extends window.htmPreact.Component {
  constructor(props) { super(props); this.state = { q: '', on: 0, state: Places.all.length ? 'ready' : 'idle' }; }
  load() {
    if (this.state.state === 'ready' || this.state.state === 'loading') return;
    this.setState({ state: 'loading' });
    Places.load().then(() => this.setState({ state: 'ready' }), () => this.setState({ state: 'failed' }));
  }
  found() {
    const { q } = this.state, s = readSpot(q);
    if (s) {
      const near = Places.nearest(s.at);
      const name = (s.name || (near ? 'Near ' + near.name : 'Pinned place')).slice(0, 60);
      return [{ name, key: plain(name), at: s.at, country: near ? near.country : 'from your link' }];
    }
    return Places.search(q);
  }
  componentDidUpdate(_, old) {
    if (old.q === this.state.q && old.state === this.state.state && old.on === this.state.on) return;
    const el = this.base && this.base.querySelector('.at, p');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }
  choose(p) { if (!p || this.props.taken.includes(nameFor(p))) return; this.setState({ q: '', on: 0 }); this.props.onPick(p); }
  render({ id, label, hint, taken }, { q, on, state }) {
    const { html } = window.htmPreact, list = q.trim() ? this.found() : [], at = Math.min(on, list.length - 1);
    const keys = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.setState({ on: Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))) }); }
      if (e.key === 'Enter') { e.preventDefault(); this.choose(list[at]); }
      if (e.key === 'Escape' && q) { e.preventDefault(); this.setState({ q: '' }); }
    };
    const short = /goo\.gl/i.test(q);
    const note = q.trim().length < 2 || list.length ? '' : short ? 'Short links don’t hold the location. Open it, then copy the full address from your browser.'
      : state === 'failed' ? 'The list of places couldn’t be loaded. Type again to retry.' : state !== 'ready' ? 'Loading places' : 'Nothing found. Paste the place’s full Google Maps link instead.';
    return html`<div class="find">
<input id=${id} role="combobox" aria-label=${label} aria-expanded=${list.length > 0} aria-controls=${id + '-list'} aria-activedescendant=${list.length ? id + '-' + at : undefined} autocomplete="off" placeholder=${hint} value=${q}
 onFocus=${() => this.load()} onInput=${(e) => { this.load(); this.setState({ q: e.target.value, on: 0 }); }} onKeyDown=${keys} />
${list.length > 0 && html`<ul id=${id + '-list'} role="listbox" aria-label="Places">${list.map((p, i) => { const used = taken.includes(nameFor(p)); return html`<li id=${id + '-' + i} role="option" aria-selected=${i === at} aria-disabled=${used} class=${i === at ? 'at' : ''} onClick=${() => this.choose(p)}><b>${p.name}</b><span>${used ? 'On your trip' : (p.state ? p.state + ', ' : '') + p.country}</span></li>`; })}</ul>`}
${note && html`<p role="status">${note}</p>`}
</div>`;
  }
}
