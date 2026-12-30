// The route, its stops and the place names, drawn over the tiles from atlas.js.
// Leaflet moves every layer together, so nothing here runs while you drag.
// Names with a type other than town or capital are placed on a 1000-unit map of Iberia.
const ATLAS_LABELS = [
  ['SPAIN',453,432,'country'],['PORTUGAL',194,390,'country',-78],
  ['FRANCE',907,34,'country'],['MOROCCO',340,835,'country'],['ALGERIA',913,872,'country'],
  ['Atlantic Ocean',-18,396,'water',-77],['Mediterranean Sea',867,586,'water',-12],
  ['Bay of Biscay',455,-10,'water'],
  ['Madrid',-3.7,40.42,'capital'],['Bilbao',-2.93,43.26],['Valencia',-.38,39.47],['Málaga',-4.42,36.72],
  ['Porto',-8.61,41.15],['Lisbon',-9.14,38.72],['Barcelona',2.17,41.39],['Seville',-5.98,37.39],['Granada',-3.6,37.18],
  ['Zaragoza',-.88,41.65],['Valladolid',-4.72,41.65],['Salamanca',-5.66,40.97],['Santander',-3.8,43.46],
  ['Santiago de Compostela',-8.54,42.88],['Murcia',-1.13,37.99],['Córdoba',-4.78,37.89],['Faro',-7.93,37.02],
  ['Palma',2.65,39.57],['Tangier',-5.81,35.76],['Algiers',3.06,36.75],['Toulouse',1.44,43.6],
  ['A Coruña',-8.4,43.36],['Gijón',-5.66,43.54],['Burgos',-3.7,42.34],['Alicante',-.48,38.35],
  ['Coimbra',-8.43,40.2],['Cáceres',-6.37,39.47],['Badajoz',-6.97,38.88],['Fès',-5,34.03],
  ['Pamplona',-1.64,42.82],['Toledo',-4.02,39.86],['Albacete',-1.86,39],['León',-5.57,42.6],
  ['Ibiza',1.43,38.91],['Vigo',-8.72,42.23],['Cádiz',-6.29,36.53],['Gibraltar',-5.35,36.14],
  ['Almería',-2.46,36.84],['Girona',2.82,41.98],['Lleida',.62,41.62],['Marseille',5.38,43.3],
  ['Bordeaux',-.58,44.84],['Montpellier',3.88,43.61],['Oran',-.65,35.7],['Rabat',-6.8,34.02],
  ['Casablanca',-7.59,33.57],['Nantes',-1.55,47.22],['Lyon',4.83,45.76],['Paris',2.35,48.86],
].map(([name,x,y,type='town',angle=0]) => {
  const town = type === 'town' || type === 'capital';
  return { name, angle, type, lng: town ? x : x*.0145-10.5, m: town ? mercator(y) : mercator(44.2)-y*.0145 };
});
const DETAIL = { west:-16.875, east:14.0625, south:mercator(31.95), north:mercator(48.92) }; // where atlas-worker.js has terrain and roads
const inDetail = (lng,m) => lng > DETAIL.west && lng < DETAIL.east && m > DETAIL.south && m < DETAIL.north;
const NEAR = 12, STREET = 19;
// Keep the layer when opening a local map. A fresh page starts offline.
let preferredLayer = 'atlas';
const MAP_LAYERS = [
  ['atlas','Map','map','Built-in map'],
  ['streets','Streets','route','Street map from OpenStreetMap (online)'],
  ['satellite','Satellite','globe','Satellite and aerial imagery (online)'],
];

const limit = (x, min, max) => Math.max(min, Math.min(max,x));

// Leaflet positions the element. A real button keeps the keyboard and screen readers working.
const ButtonIcon = L.Icon.extend({ createIcon() { return this.options.element; }, createShadow() { return null; } });

// Lines are lists of [longitude, Mercator degrees].
const nearLng = (lng, to) => lng + 360*Math.round((to-lng)/360);
const alongside = (line, from) => { let last = from; return line.map(([lng,lat]) => [last = nearLng(lng,last), mercator(lat)]); };
// The shortest way over the globe, which is roughly how planes fly.
const flightLine = (a, b) => {
  const rad = Math.PI/180, vec = ({lng,m}) => { const y = atlasLatitude(m)*rad, x = lng*rad; return [Math.cos(y)*Math.cos(x), Math.cos(y)*Math.sin(x), Math.sin(y)]; };
  const p = vec(a), q = vec(b), angle = Math.acos(limit(p[0]*q[0]+p[1]*q[1]+p[2]*q[2],-1,1));
  if (angle < 1e-6) return [[a.lng,a.m],[b.lng,b.m]];
  return alongside(Array.from({length:65}, (_, i) => {
    const s = Math.sin(angle*(1-i/64)), t = Math.sin(angle*i/64), [x,y,z] = p.map((n,k) => n*s+q[k]*t);
    return [Math.atan2(y,x)/rad, Math.atan2(z,Math.hypot(x,y))/rad];
  }), a.lng);
};
// Far out, thousands of bends in a road share a few pixels. Long lines get a thinner copy
// for every second zoom level, made when it is first shown and never off by half a pixel.
const THIN = new WeakMap();
const thinned = (line, zoom) => {
  const z = 2*Math.ceil(zoom/2);
  if (line.length < 200 || z > 15) return line;
  if (!THIN.has(line)) THIN.set(line,[]);
  const levels = THIN.get(line);
  return levels[z] ||= L.LineUtil.simplify(line.map(at => ({x:at[0], y:at[1], at})), .4*360/(256*2**z)).map(p => p.at);
};
// Leaflet rounds each point to a whole pixel, which puts kinks in long, gentle lines.
class RouteLine extends L.Polyline {
  constructor(line, options) {
    super([line[0],line.at(-1)].map(([lng,m]) => [atlasLatitude(m),lng]), options);
    this.line = line;
  }
  _projectLatlngs(latlngs, result, bounds) {
    const zoom = this._map.getZoom(), px = 256*2**zoom/360, origin = this._map.getPixelOrigin();
    result.push(thinned(this.line,zoom).map(([lng,m]) => { const p = L.point((lng+180)*px-origin.x,(180-m)*px-origin.y); bounds.extend(p); return p; }));
  }
}
// A road keeps its line on the map, so it is only prepared once.
const PAVED = new WeakMap();
const paved = (road, from, to) => {
  const old = PAVED.get(road);
  if (old && [from,to].every((p,i) => p.every((n,k) => n === old[i][k]))) return old[2];
  const line = [from, ...alongside(road,from[0]), to];
  PAVED.set(road,[from,to,line]);
  return line;
};
const MIDDLES = new WeakMap();
const lineMiddle = (line) => {
  if (!MIDDLES.has(line)) MIDDLES.set(line,findMiddle(line));
  return MIDDLES.get(line);
};
const findMiddle = (line) => {
  const steps = line.slice(1).map((p,i) => Math.hypot(p[0]-line[i][0],p[1]-line[i][1]));
  let left = steps.reduce((n,d) => n+d,0)/2;
  const i = Math.max(0,steps.findIndex(d => (left -= d) <= 0)), t = steps[i] ? 1+left/steps[i] : 0;
  return [0,1].map(k => line[i][k]+(line[i+1][k]-line[i][k])*t);
};

// The last views of local maps that were moved, so coming back to a city shows the same area.
const LAST_VIEWS = new Map();
const keepRecent = (recent, id, value) => {
  recent.delete(id); recent.set(id,value);
  if (recent.size > 8) recent.delete(recent.keys().next().value);
};

class RouteMap extends window.htmPreact.Component {
  constructor(props) {
    super(props);
    this.state = { w:0, h:0, zoom:0, relief:true, layer:preferredLayer, collapsed:false, failed:false, offline:false };
    this.pins = new Map();   // stop name -> its button on the map
    this.legs = new Map();   // stop name -> the button for the journey to it
    this.countries = []; this.towns = [];
    this.drawn = 0;          // goes up when the lines change
    this.fitted = true;      // until the person moves the map, keep the whole route in view
  }
  componentDidMount() {
    this.size = new ResizeObserver(([entry]) => {
      const {width:w, height:h} = entry.contentRect;
      if (w && h) this.setState({w,h});
    });
    this.size.observe(this.base);
  }
  // One map serves all cities. Only its stops, lines and view change.
  leave(id) {
    if (!id || !this.map) return;
    this.land();
    keepRecent(LAST_VIEWS, id, this.fitted ? null : {center:this.map.getCenter(), zoom:this.map.getZoom()});
  }
  arrive() {
    const view = LAST_VIEWS.get(this.props.v.id);
    if (!view || view.zoom > this.maxZoom) { this.fit(false); return; }
    this.fitted = false;
    this.map.setView(view.center, view.zoom, {animate:false});
    this.layout();
  }
  componentWillUnmount() {
    this.leave(this.props.v.id);
    this.size.disconnect();
    cancelAnimationFrame(this.gliding?.frame);
    this.gliding = null;
    this.map?.remove();
    this.map = null;
  }
  componentDidUpdate(prev, old) {
    const {w,h,relief,layer,collapsed} = this.state;
    if (!w) return;
    if (!this.map) { this.create(); return; }
    const arrived = this.props.v.id !== prev.v.id;
    if (arrived) this.leave(prev.v.id);
    if (relief !== old.relief) this.drawAtlas();
    const layerChanged = layer !== old.layer || layer === 'satellite' && this.inJapan !== this.hasJapan(prev.v);
    if (layerChanged) this.drawLayer(this.fitted && this.props.v.local && old.layer === 'atlas' && old.zoom >= NEAR);
    const {v} = this.props;
    const newRoad = v.local && v.road !== prev.v.road;
    const moved = this.drawRoute();
    const resized = w !== old.w || h !== old.h;
    if (resized) this.map.invalidateSize({pan:false});
    if (arrived) this.arrive();
    else if (moved || this.fitted && (resized || collapsed !== old.collapsed)) this.fit(!resized);
    else if (newRoad && this.fitted && this.roadBounds?.some(p=>!this.map.getBounds().contains([atlasLatitude(p.m),p.lng]))) this.fit(false);
    else this.layout();
  }

  create() {
    const el = this.base.querySelector('.pan'), still = this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map = this.map = L.map(el, {
      zoomControl:false, attributionControl:false, trackResize:false, minZoom:0, maxZoom:this.maxZoom,
      zoomSnap:.25, zoomDelta:.5, scrollWheelZoom:false,
      zoomAnimation:!still, fadeAnimation:!still, markerZoomAnimation:!still, inertia:!still,
      renderer:L.svg({padding:.6}),
    });
    this.names = map.createPane('names');
    this.names.setAttribute('aria-hidden','true');
    this.track = L.layerGroup().addTo(map);
    const free = () => { this.fitted = false; };
    map.on('dragstart', free);
    map.on('click', e => {
      if (!this.props.v.onDrop || e.originalEvent.target.closest('button')) return;
      const {lng,lat} = e.latlng.wrap();
      this.props.v.onDrop([lng,lat]);
    });
    for (const type of ['dblclick','touchmove']) el.addEventListener(type, free, {passive:true});
    el.addEventListener('pointerdown', () => this.land(), {capture:true});
    el.addEventListener('wheel', e => {
      e.preventDefault();
      // Firefox may count lines. A trackpad pinch arrives as small steps with ctrlKey set.
      const delta = limit(e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 4 : 1), -240, 240);
      this.glide(-delta*.003, map.mouseEventToContainerPoint(e));
    }, {passive:false});
    el.addEventListener('keydown', e => {
      if (e.target !== el || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter' && this.props.v.onDrop) {
        e.preventDefault();
        const {lng,lat} = map.getCenter().wrap();
        this.props.v.onDrop([lng,lat]);
        return;
      }
      if (e.key === '0') { e.preventDefault(); this.fit(); }
      else if (/^(Arrow|[-+=])/.test(e.key)) free();
    });
    // Names keep their size, so they are laid out again after each zoom.
    map.on('zoomstart', () => { this.names.style.visibility = 'hidden'; });
    map.on('moveend', () => { this.layout(); this.setState({zoom:map.getZoom()}); });
    this.drawRoute();
    this.arrive();
    this.drawAtlas();
    if (this.state.layer !== 'atlas') this.drawLayer();
    loadAtlasTowns().then(towns => {
      if (!this.map) return;
      this.towns = towns;
      this.layout();
    });
  }
  // The new layer goes on top of the old one, which leaves once it is covered.
  drawAtlas() {
    const old = this.atlas, layer = this.atlas = new AtlasLayer(this.state.relief);
    layer.on('countries', ({countries}) => {
      this.countries = countries.map(([name,x,m,wide]) => ({name, lng:x/100, m:m/100, wide:wide/100}));
      if (this.map) this.layout();
    });
    layer.on('unavailable', () => this.setState({failed:true}));
    if (old) layer.once('load', () => old.remove());
    layer.addTo(this.map);
  }
  hasJapan(v) { return v.stops.some(s=>s.country === 'Japan'); }
  get inJapan() { return this.hasJapan(this.props.v); }
  get maxZoom() {
    return this.state.layer === 'satellite' ? (this.inJapan ? 18 : 15) : this.state.layer === 'streets' ? STREET : NEAR;
  }
  // Only fetch imagery after selection. The atlas stays underneath so
  // missing tiles never hide the route. Wait for pan/zoom to settle.
  drawLayer(refit = false) {
    this.land();
    this.onlineLayer?.remove();
    this.onlineLayer = null;
    this.map.setMaxZoom(this.maxZoom);
    if (this.state.layer === 'atlas') return;
    // Fit close clusters before requesting tiles at the new zoom.
    if (refit) this.fit(false);
    const options = {maxZoom:this.maxZoom,zIndex:2,keepBuffer:1,updateWhenIdle:true,updateWhenZooming:false};
    const group = this.onlineLayer = L.layerGroup();
    const tiles = this.state.layer === 'streets'
      ? L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',options)
      : L.tileLayer('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg',
          {...options,maxNativeZoom:14});
    let failed = false;
    tiles.on('loading',()=>{failed=false;});
    tiles.on('tileerror',()=>{failed=true;});
    tiles.on('load',()=>{
      if (this.map && group === this.onlineLayer && failed !== this.state.offline) this.setState({offline:failed});
    });
    tiles.addTo(group);
    if (this.state.layer === 'satellite' && this.inJapan) {
      // GSI fills in Japanese cities at close zooms. Where coverage ends,
      // the global Sentinel layer is already visible beneath it.
      L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
        {...options,zIndex:3,minZoom:14,maxNativeZoom:18,bounds:[[24,122],[46,146]]}).addTo(group);
    }
    group.addTo(this.map);
  }

  // Only replace the two path layers when routing finishes. The pins, tiles
  // and current map view stay in place, even if the user has started moving.
  drawLoop() {
    const {road,showRoute,mode} = this.props.v;
    this.track.clearLayers();
    this.loopLine = this.roadBounds = null;
    this.drawn++;
    if (!showRoute || this.stops.length < 2) return;
    if (mode === 'transit') {
      // Never substitute car directions for a missing train connection.
      if (!road) return;
      this.drawRail(road.legs);
    } else if (road) {
      this.loopLine = alongside(unpackLine(road.geometry),this.stops[0].lng);
    }
    if (this.loopLine?.length) {
      let west=Infinity, east=-Infinity, south=Infinity, north=-Infinity;
      for (const [lng,m] of this.loopLine) {
        west=Math.min(west,lng); east=Math.max(east,lng);
        south=Math.min(south,m); north=Math.max(north,m);
      }
      this.roadBounds = [{lng:west,m:south},{lng:east,m:north}];
    }
    if (mode === 'transit') return;
    const line = this.loopLine || [...this.stops,this.stops[0]].map(s=>[s.lng,s.m]);
    for (const className of ['halo',!road ? 'outing preview' : mode==='walking' ? 'outing on-foot' : 'outing']) {
      new RouteLine(line,{className,interactive:false,smoothFactor:road ? 1.1 : 0}).addTo(this.track);
    }
  }
  drawRail(legs) {
    const paths = {rail:[],walk:[]}, stations = new Map();
    this.loopLine = [];
    for (const leg of legs) {
      for (const s of leg?.segments || []) {
        const path = s.points.map(([lng,lat])=>[lat,lng]);
        paths[s.kind].push(path);
        for (const [lat,lng] of path) this.loopLine.push([lng,mercator(lat)]);
        if (s.kind === 'rail') {
          stations.set(path[0].join(),[path[0],s.from]);
          stations.set(path.at(-1).join(),[path.at(-1),s.to]);
        }
      }
    }
    // Batch the whole loop into a handful of SVG paths, even with transfers.
    for (const kind of ['rail','walk']) {
      if (!paths[kind].length) continue;
      for (const className of ['halo','outing '+(kind==='walk'?'access-walk':'rail-ride')]) {
        L.polyline(paths[kind],{className,interactive:false,smoothFactor:1}).addTo(this.track);
      }
    }
    for (const [point,name] of stations.values()) {
      L.circleMarker(point,{className:'rail-station',radius:4})
        .bindTooltip(document.createTextNode(name),{direction:'top'}).addTo(this.track);
    }
  }

  // Updates the stops and journeys in place. Returns true when the stops themselves changed.
  drawRoute() {
    const {stops,local,showRoute} = this.props.v;
    const key = JSON.stringify(stops.map(s=>[s.name,s.label,s.at,s.bg,s.leg,s.range,s.land,s.hidden,s.trips?.map(t=>[t.text,t.booked,t.hidden])]).concat(local ? [showRoute,this.props.v.mode] : Roads.version));
    const roadChanged = local && this.road !== this.props.v.road;
    this.road = this.props.v.road;
    if (key === this.routeKey) {
      if (roadChanged) this.drawLoop();
      return false;
    }
    this.routeKey = key;
    const spots = routeCoordinates(stops);
    this.stops = stops.map((s,i) => ({name:s.name, at:s.at, lng:spots[i][1], m:mercator(spots[i][0])}));
    this.shown = this.stops.filter((s,i) => !stops[i].hidden);
    this.links = local ? [] : this.findLinks(stops);
    // Dates, names and other details don't change the lines.
    const lineKey = JSON.stringify(local ? [showRoute,this.props.v.mode,stops.map(s=>s.at)] : this.links.map(l=>[l.id,l.type,l.booked,l.line.length,l.middle,l.ends]));
    if (lineKey !== this.lineKey || roadChanged) {
      this.lineKey = lineKey;
      if (local) this.drawLoop(); else this.drawLinks();
    }

    for (const [group,used] of [[this.legs,this.links.map(l=>l.id)],[this.pins,this.shown.map(s=>s.name)]]) for (const [id,p] of group) {
      if (!used.includes(id)) { p.marker.remove(); group.delete(id); }
    }
    for (const l of this.links) {
      const {el} = this.button(this.legs, l.id, 'leg', l.middle, l.name);
      if (el.dataset.type !== l.type) { el.dataset.type = l.type; window.htmPreact.render(icon(l.type,16), el); }
      el.title = l.title;
      el.setAttribute('aria-label', l.label);
    }
    stops.forEach((s,i) => {
      if (s.hidden) return;
      const {el} = this.button(this.pins, s.name, 'pin', [this.stops[i].lng,this.stops[i].m]);
      if (!el.firstChild) {
        el.append(Object.assign(document.createElement('span'),{className:'marker'}), Object.assign(document.createElement('span'),{className:'pin-name',textContent:s.name}));
      }
      el.lastChild.textContent = s.label || s.name;
      if (local && !i) window.htmPreact.render(icon('bed',18),el.firstChild);
      else el.firstChild.textContent = s.n;
      el.style.setProperty('--color', s.bg);
      const title = s.label || s.name;
      el.title = title + ' · ' + s.range + (local ? '' : ' · Open local map');
      el.setAttribute('aria-label', local ? title + ', ' + s.range : s.n + '. ' + s.name + ', ' + s.range + ', open local map');
    });
    // Tab moves through the stops in the order of the trip.
    const order = JSON.stringify(this.stops), moved = order !== this.order;
    const buttons = JSON.stringify([order,...this.legs.keys(),'',...this.pins.keys()]);
    if (buttons !== this.buttons) {
      this.buttons = buttons;
      this.order = order;
      for (const {id} of this.links) this.map.getPane('markerPane').append(this.legs.get(id).el);
      for (const {name} of this.shown) this.map.getPane('markerPane').append(this.pins.get(name).el);
    }
    return moved;
  }
  drawLinks() {
    this.track.clearLayers();
    this.drawn++;
    // From far away a road is a wiggle. Smooth it more than a flight, which has no bends to lose.
    const line = (l,className) => new RouteLine(l.line,{className:className+(l.type === 'plane' ? '' : ' ground'), interactive:false, smoothFactor:l.type === 'plane' ? .2 : 2.2}).addTo(this.track);
    for (const l of this.links) line(l,'halo');
    for (const l of this.links) line(l,l.booked ? 'booked' : 'unbooked');
  }
  // What to draw for each journey. Drives and ferries follow the real route once it is known.
  findLinks(stops) {
    const links = [], wanted = new Set();
    const ground = (a, b, type) => {
      const kind = type === 'ferry' ? 'ferry' : 'car', from = [a.lng,a.m], to = [b.lng,b.m];
      if (type === 'train') return [from,to];
      const road = Roads.get(kind,a.at,b.at);
      if (!road) { wanted.add(Roads.key(kind,a.at,b.at)); Roads.want(kind,a.at,b.at); return [from,to]; }
      return paved(road.line,from,to);
    };
    this.stops.slice(1).forEach((b,i) => {
      const a = this.stops[i], s = stops[i+1], type = transport(s.leg);
      const [main,drive] = s.trips;
      const add = (id, type, from, to, line, title, label) => links.push({id, name:s.name, type, booked:(id === b.name ? main : drive).booked, title, label, line, ends:[from,to], middle:lineMiddle(line)});
      const title = legLabel(main.text), label = title + ' to ' + s.name;
      if (type !== 'plane') { if (!main.hidden) add(b.name, type, a, b, ground(a,b,type), title, label); return; }
      // A flight may land at another stop, with a drive from there.
      const at = s.land && spot(s.land);
      const land = at ? this.stops.find(p=>p.name === s.land) || {name:s.land, at, lng:nearLng(at[0],a.lng), m:mercator(at[1])} : b;
      // Flights there and back share one line.
      const pair = [a.name,land.name].sort().join('>'), same = links.find(l=>l.pair === pair);
      if (main.hidden) {
        // The other direction may still draw the line.
      } else if (same) {
        same.booked &&= main.booked;
        same.title += ' / ' + title;
        same.label = 'Flights between ' + a.name + ' and ' + land.name;
      } else {
        add(b.name, type, a, land, flightLine(a,land), title, title + ' to ' + land.name);
        links.at(-1).pair = pair;
      }
      if (drive && !drive.hidden) add(b.name+' drive', 'car', land, b, ground(land,b,'car'), 'Drive from ' + land.name, 'Drive from ' + land.name + ' to ' + b.name);
    });
    Roads.only(wanted);
    return links;
  }
  button(group, id, className, [lng,m], name = id) {
    let p = group.get(id);
    const at = [atlasLatitude(m),lng];
    if (p) { p.marker.setLatLng(at); return p; }
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.addEventListener('click', e => {
      // A drag that starts on a button ends in a click too. A key press has no detail.
      if (e.detail && this.map.dragging.moved()) return;
      const stop = this.props.v.stops.find(s=>s.name === name);
      if (!stop || this.props.v.onDrop) return;
      if (className === 'pin' && !this.props.v.local) stop.openMap();
      else stop.pick(className === 'leg' ? 'travel' : 'stop');
    });
    const marker = L.marker(at,{icon:new ButtonIcon({element:el}), interactive:false, keyboard:false, zIndexOffset:className === 'pin' ? 1000 : 0}).addTo(this.map);
    p = {el,marker};
    group.set(id,p);
    return p;
  }

  // How much of the map's lower edge the timeline covers.
  get reserve() { return this.props.v.local ? (this.compact ? 57 : 20) : this.state.collapsed ? 42 : this.state.w < 640 ? 113 : 131; }
  focusPlace(name) {
    const point = this.stops?.find(s => s.name === name);
    if (!point) return;
    this.land();
    this.fitted = false;
    const zoom = Math.max(this.map.getZoom(), Math.min(16,this.maxZoom));
    this.map.setView([atlasLatitude(point.m), point.lng], zoom, {animate:!this.still});
  }
  fit(animate = true) {
    const {w,h} = this.state, left = w < 500 ? 39 : 84, right = w < 500 ? (this.compact ? 39 : 74) : 98;
    const visible = [...this.shown, ...this.links.flatMap(l=>l.ends), ...(this.roadBounds || [])], stops = visible.length ? visible : this.stops;
    const lngs = stops.map(s=>s.lng), ms = stops.map(s=>s.m);
    const west = Math.min(...lngs), east = Math.max(...lngs), south = Math.min(...ms), north = Math.max(...ms);
    const top = Math.min(66,h*.16), bottom = Math.min(this.reserve+44,h*.5);
    const scale = Math.min((w-left-right)/Math.max(east-west,1e-6), (h-top-bottom)/Math.max(north-south,1e-6));
    // One stop, or a few close together, should still show the country around them.
    const maximum = this.props.v.local ? (stops.length < 2 ? 11 : Math.min(16,this.maxZoom)) : stops.length < 2 ? 7 : 9;
    const zoom = limit(Math.floor(Math.log2(scale*360/256)*4)/4, 0, maximum);
    const px = 256*2**zoom/360;
    this.land();
    this.fitted = true;
    this.map.setView([atlasLatitude((south+north)/2 - (bottom-top)/2/px), (west+east)/2 + (right-left)/2/px], zoom, {animate});
  }
  // Leaflet ignores the wheel while a zoom is animating, so fast scrolling loses
  // steps. Follow a moving goal instead, with the calls its own pinch zoom uses.
  glide(by, point) {
    const {map} = this;
    if (map._animatingZoom) return;
    this.fitted = false;
    if (!this.gliding) {
      map._stop();   // stop() would also start a zoom of its own
      map._moveStart(true,false);
      this.gliding = {goal:map.getZoom(), time:performance.now()};
      this.gliding.frame = requestAnimationFrame(now => this.step(now));
    }
    const g = this.gliding;
    g.goal = limit(g.goal+by, map.getMinZoom(), map.getMaxZoom());
    if (!g.point?.equals(point)) { g.point = point; g.anchor = map.containerPointToLatLng(point); }
  }
  step(now) {
    const g = this.gliding, zoom = this.map.getZoom(), left = g.goal-zoom;
    if (this.still || Math.abs(left) < .004) { this.land(); return; }
    this.zoomTo(zoom + left*(1-Math.exp(-Math.max(1,now-g.time)/55)));
    g.time = now;
    g.frame = requestAnimationFrame(t => this.step(t));
  }
  // Keeps the place under the pointer where it is.
  zoomTo(zoom) {
    const {map} = this, {point,anchor} = this.gliding;
    map._move(map.unproject(map.project(anchor,zoom).subtract(point).add(map.getSize().divideBy(2)),zoom), zoom);
  }
  // Ends a glide where it was heading.
  land() {
    if (!this.gliding) return;
    cancelAnimationFrame(this.gliding.frame);
    this.zoomTo(this.gliding.goal);
    this.gliding = null;
    this.map._moveEnd(true);
  }

  // Dense districts can put several markers on the same few pixels.
  // Fan the buttons out, keeping the route and a stem at the actual point.
  separatePins(pins) {
    const placed = [];
    for (const p of pins) {
      const el = this.pins.get(p.name).el;
      const fits = (x,y) => placed.every(q=>Math.hypot(x-q.x,y-q.y)>=36);
      let dx=0, dy=0;
      if (!fits(p.x,p.y)) {
        outer: for (let r=12; r<=132; r+=12) {
          for (let i=0; i<16; i++) {
            const x = Math.round(r*Math.sin(i*Math.PI/8)), y = Math.round(r*Math.cos(i*Math.PI/8));
            if (fits(p.x+x,p.y+y)) { dx=x; dy=y; break outer; }
          }
        }
      }
      el.style.translate = `calc(-50% + ${dx}px) calc(-50% + ${dy}px)`;
      el.style.setProperty('--stem',Math.hypot(dx,dy)+'px');
      el.style.setProperty('--angle',Math.atan2(-dy,-dx)+'rad');
      p.x += dx; p.y += dy;
      placed.push(p);
    }
  }

  // Places the names in the gaps between the stops, journeys and controls.
  layout() {
    const {map} = this, {v} = this.props, {w,h,layer} = this.state, small = w < 640, phone = w < 500;
    const zoom = map.getZoom(), px = 256*2**zoom/360, origin = map.getPixelBounds().min, offset = map.containerPointToLayerPoint([0,0]);
    const X = lng => (lng+180)*px-origin.x, Y = m => (180-m)*px-origin.y;
    // Nothing to do unless the view, the stops or the lines changed.
    const key = JSON.stringify([zoom,origin.x,origin.y,offset.x,offset.y,w,h,this.state.collapsed,this.compact,layer,this.drawn,this.towns.length,this.countries.length,
      v.local,v.onlyOne,v.showRoute,v.mode,v.stops.map(s=>[s.name,s.label,s.at,s.hidden,!!s.sel])]);
    if (key === this.laidOut) { this.names.style.visibility = ''; return; }
    this.laidOut = key;
    const space = Math.max(130,h-this.reserve), middle = space/2;

    const tools = small ? 37 : 43, detailed = this.stops.some(s=>inDetail(s.lng,s.m));
    const toolsEnd = (small ? 150 : 180) + (detailed && layer === 'atlas' ? 54 : 0);
    const occupied = this.compact ? [{x:w-94,y:space-25,r:94,t:22}] : [{x:w-tools,y:toolsEnd/2,r:tools,t:toolsEnd/2}];
    if (!v.onlyOne || v.local) occupied.push({x:130,y:42,r:small?109:146,t:31});
    occupied.push({x:w-(small?125:209),y:42,r:small?70:150,t:31});
    const intersects = (x,y,r,t) => occupied.some(q => Math.abs(q.x-x)<q.r+r && Math.abs(q.y-y)<q.t+t);
    const pins = this.stops.map((s,i) => ({name:s.name, title:v.stops[i].label || s.name, sel:v.stops[i].sel, x:X(s.lng), y:Y(s.m)})).filter((p,i) => !v.stops[i].hidden);
    if (v.local) {
      this.separatePins(pins);
      for (const p of pins) this.pins.get(p.name).el.classList.toggle('highlight', !!p.sel);
      pins.sort((a,b) => Number(b.sel) - Number(a.sel));
    }
    for (const p of pins) occupied.push({x:p.x,y:p.y,r:19,t:19});
    for (const l of this.links) {
      const [a,b] = l.ends, x = X(l.middle[0]), y = Y(l.middle[1]);
      const show = Math.hypot(X(b.lng)-X(a.lng),Y(b.m)-Y(a.m)) > (small?70:62) && !intersects(x,y,12,12);
      this.legs.get(l.id).el.style.display = show ? '' : 'none';
      if (show) occupied.push({x,y,r:17,t:17});
    }
    // Keep names clear of the route. Stop names may cover it when there is no other room.
    const route = [];
    const trace = (line, r) => {
      let last = null;
      for (const [lng,m] of thinned(line,zoom)) {
        const p = {x:X(lng),y:Y(m)}, d = last ? Math.hypot(p.x-last.x,p.y-last.y) : 0;
        if (last && d < 12) continue;
        const near = !last || Math.max(p.x,last.x)>-w/2 && Math.min(p.x,last.x)<w*1.5 && Math.max(p.y,last.y)>-h/2 && Math.min(p.y,last.y)<h*1.5;
        const steps = Math.min(400,Math.max(1,Math.round(d/12)));
        if (near) for (let i=1; i<=steps; i++) {
          const t = last ? i/steps : 1, x = last ? last.x+(p.x-last.x)*t : p.x, y = last ? last.y+(p.y-last.y)*t : p.y;
          if (x>-w/2 && x<w*1.5 && y>-h/2 && y<h*1.5) route.push({x,y,r,t:r});
        }
        last = p;
      }
    };
    for (const {line} of this.links) trace(line,5);
    if (this.loopLine) trace(this.loopLine,6);
    else if (v.local && v.showRoute && v.mode !== 'transit' && this.stops.length>1) trace([...this.stops,this.stops[0]].map(s=>[s.lng,s.m]),6);
    const onRoute = (x,y,r,t) => route.some(q => Math.abs(q.x-x)<r && Math.abs(q.y-y)<t);
    for (const p of pins) {
      const label = this.pins.get(p.name).el.lastChild;
      const width = Math.min(175,19+p.title.length*(small?6.7:8)), r = width/2;
      const below = p.y > middle;
      const vertical = [limit(p.x,r+5,w-r-5)-p.x,below?40:-40], side = [p.x<w/2 ? -r-24:r+24,0];
      const placements = [vertical, side, [-side[0],0], [0,-vertical[1]]];
      if (Math.abs(p.y-middle)<space*.2 && !v.onlyOne && !phone) placements.unshift(side);
      const free = placements.filter(([a,b])=>p.x+a-r>=5 && p.x+a+r<=w-5 && p.y+b>12 && p.y+b<space-5 && !intersects(p.x+a,p.y+b,r,14));
      // Stops outside the view keep a name, ready for when they are dragged in.
      const outside = p.x<0 || p.x>w || p.y<0 || p.y>space;
      const choice = outside ? [0,-40] : free.find(([a,b])=>!onRoute(p.x+a,p.y+b,r,13)) || free[0]
        // The open stop always has a name, unless it would look like another stop's.
        || p.sel && [vertical,[vertical[0],-vertical[1]]].find(([a,b])=>!pins.some(q=>q !== p && Math.abs(q.x-p.x-a)<r+15 && Math.abs(q.y-p.y-b)<29));
      label.style.display = choice ? '' : 'none';
      if (!choice) continue;
      label.style.left = `calc(50% + ${choice[0]}px)`;
      label.style.top = `calc(50% + ${choice[1]}px)`;
      occupied.push({x:p.x+choice[0],y:p.y+choice[1],r:r+5,t:19});
    }
    occupied.push(...route);

    // Fill half a screen around the view too, so names are there during a drag.
    const names = [], centre = (w/2+origin.x)/px-180, taken = new Set(pins.flatMap(p=>[p.name,p.title]));
    const add = ({name,lng,m,type,angle=0}, down=0) => {
      const town = type === 'town' || type === 'capital';
      const x = X(lng+360*Math.round((centre-lng)/360)), y = Y(m)+down;
      if (x<-w/2 || x>w*1.5 || y<-h/2 || y>h*1.5 || town && taken.has(name)) return;
      const vertical = Math.abs(angle)>45;
      const r = vertical ? 10 : (town ? 3.6:6)*name.length+8, t = vertical ? name.length*5 : 14;
      const center = town ? x+r-4 : x;
      if (intersects(center,y,r,t)) return;
      const gap = zoom < 5 || !inDetail(lng,m);
      occupied.push({x:center,y,r:r+(gap?26:0),t:t+(gap?11:0)});
      const el = document.createElement('span');
      el.className = 'place ' + type;
      el.textContent = name;
      el.style.left = x+offset.x+'px';
      el.style.top = y+offset.y+'px';
      if (angle) el.style.rotate = angle+'deg';
      names.push(el);
    };
    if (layer !== 'streets') {
      const drawn = new Set();
      if (zoom >= 5) for (const p of ATLAS_LABELS) {
        if (p.type === 'country') drawn.add(p.name);
        if (p.type !== 'town' || zoom >= 5.75) add(p);
      }
      for (const c of this.countries) {
        const wide = c.wide*px, name = c.name.toUpperCase();
        if (drawn.has(name)) continue;
        if (wide > name.length*11) add({...c,name,type:'country'});
        else if (wide > 14 && px > 28) add({...c,type:'island'},14);
      }
      // Towns come largest first. Keep one in each square of the map.
      const cells = new Set(), top = 180-(origin.y-h/2)/px, bottom = 180-(origin.y+h*1.5)/px, reach = w/px;
      for (const p of this.towns) {
        if (p.m > top || p.m < bottom || zoom >= 5 && zoom < 7.5 && inDetail(p.lng,p.m)) continue;
        if (Math.abs(p.lng+360*Math.round((centre-p.lng)/360)-centre) > reach) continue;
        const cell = Math.floor((p.lng+180)*px/100) + ':' + Math.floor((180-p.m)*px/78);
        if (cells.has(cell)) continue;
        cells.add(cell);
        add(p);
      }
    }
    this.names.replaceChildren(...names);
    this.names.style.visibility = '';
  }

  render({v},{w,h,zoom,relief,layer,collapsed,failed,offline}) {
    const small = w < 640, phone = w < 500;
    const dayWidth = v.local ? 0 : Math.max(phone ? 18 : small ? 25 : 31, (w - (small?82:124)) / v.days.length);
    const detailed = v.stops.some(s=>inDetail(s.at[0],mercator(s.at[1])));
    this.compact = w < 380 || h < 450;
    return html`<section class=${'route '+layer+(collapsed?' collapsed':'')+(this.compact?' compact-tools':'')+(v.onDrop?' dropping':'')} aria-label=${v.local ? 'Local map of ' + v.stops[0].label : 'Map of the route'}>
      <div class="pan" tabindex="0" aria-label="Route map. Use the arrow keys to pan, plus and minus to zoom, and zero to fit the route."></div>
      ${v.roadsFailed && !failed && !offline && html`<p class="map-error" role="status">Roads couldn’t be loaded, so some lines are straight. Check your internet connection.</p>`}
      ${(failed && layer === 'atlas' || offline) && html`<p class="map-error" role="status">${offline ? 'Some tiles are unavailable. Showing the built-in map in those areas.' : 'Map outline unavailable. Your route is still visible.'}</p>`}
      ${v.local ? html`<div class="outing-tools">
        ${v.onDrop ? html`<button onClick=${v.cancelDrop}>${icon('close',17)} Cancel pin</button><span role="status">Tap map to place pin</span>`
        : html`<button onClick=${v.back}>${icon('back',17)} Trip map</button>`}
      </div>` : !v.onlyOne && html`<div class="legend"><span>Travel booked</span><span>To book</span></div>`}
      <div class="map-layers" role="group" aria-label="Map style">
        ${MAP_LAYERS.map(([id,label,glyph,title])=>html`<button key=${id} title=${title} aria-label=${label+' view'} aria-pressed=${layer === id}
          onClick=${()=>{ if (layer !== id) { preferredLayer = id; this.setState({layer:id,offline:false}); } }}>${icon(glyph,17)}<span>${label}</span></button>`)}
      </div>
      <div class="map-tools">
        <div class="map-group">
          <button title="Zoom in" aria-label="Zoom in" onClick=${()=>this.glide(.75,L.point(w/2,(h-this.reserve)/2))} disabled=${zoom>=this.maxZoom}>${icon('plus',21)}</button>
          <button title="Zoom out" aria-label="Zoom out" onClick=${()=>this.glide(-.75,L.point(w/2,(h-this.reserve)/2))} disabled=${!!w && zoom<=0}>${icon('minus',21)}</button>
        </div>
        <button class="map-group" aria-label="Fit route" title="Fit route" onClick=${()=>this.fit()}>${icon('fit',20)}</button>
        ${detailed && layer === 'atlas' && html`<button class="map-group" title="Toggle terrain" aria-label="Show terrain" aria-pressed=${relief} onClick=${()=>this.setState({relief:!relief})}>${icon('layers',20)}</button>`}
      </div>
      ${!v.local && v.narrow&&html`<button class="mobile-add" aria-label="Add destination" onClick=${v.show('add')}>${icon('pin')} Add stop</button>`}
      ${v.local ? null : collapsed ? html`<button class="expand-time" onClick=${()=>this.setState({collapsed:false})}>${icon('calendar',17)} Timeline ${icon('up',15)}</button>` : html`
       <div class="timeline">
        <div class="time-scroll" tabindex="0" aria-label="Trip timeline">
          <div class="time-axis" style=${{minWidth:v.days.length * (phone?14.5:small?25:31)+'px'}}>
            <div class="time-days" style=${{gridTemplateColumns:v.stripCols}}>
              ${v.days.map(d=>html`<span title=${d.full}>${dayWidth < 32 ? d.wd[0] : d.wd}<b>${d.num}</b></span>`)}
            </div>
            <div class="time-bars">
              ${v.stops.map(s=>html`<button style=${{left:s.left,width:s.width,'--color':s.bg}} title=${s.name+' · '+s.range}
                aria-label=${s.name+', '+s.range} onClick=${()=>s.pick('stop')}><span>${dayWidth < 30 || dayWidth*s.nights < s.name.length*7+12 ? s.n : s.name}</span></button>`)}
            </div>
          </div>
        </div>
        <button class="collapse-time" aria-label="Collapse timeline" title="Collapse timeline" onClick=${()=>this.setState({collapsed:true})}>${icon('down',16)}</button>
      </div>`}
      <span class="attribution">
        ${v.road?.legs && html`Rail adapted from <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">MLIT Japan</a> · `}
        ${layer === 'atlas' && (detailed ? 'Natural Earth · Mapzen · GeoNames · ' : 'Natural Earth · GeoNames · ')}
        ${layer === 'satellite' && html`<a href="https://cloudless.eox.at/" target="_blank" rel="noopener">EOxCloudless</a> by <a href="https://maps.eox.at/" target="_blank" rel="noopener">EOX IT Services GmbH</a> · Contains modified Copernicus Sentinel data 2025 · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a> ·
          ${this.inJapan && zoom>=13.5 && html`<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">GSI · 地理院タイル</a> · `}GeoNames · `}
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Fix the map</a>
      </span>
    </section>`;
  }
}
