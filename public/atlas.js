// Leaflet handles all gestures and translates the layers together. The
// offline worker draws only the requested XYZ tiles, once per zoom level.
const ATLAS_CACHE = new Map();
const tileKey = (c, terrain, ratio) => [terrain,ratio,c.z,c.x,c.y].join('/');
// Mercator degrees: longitude and latitude have the same scale on the map.
const mercator = lat => 180 / Math.PI * Math.asinh(Math.tan(lat * Math.PI / 180));
const atlasLatitude = y => 180 / Math.PI * Math.atan(Math.sinh(y * Math.PI / 180));

// One worker draws the tiles of every map, so opening another map doesn't load the outlines again.
const AtlasWorker = {
  layers:new Set(), countries:null, broken:!('OffscreenCanvas' in window && 'Worker' in window), serial:0,
  join(layer) {
    this.layers.add(layer);
    if (this.broken) { layer.useOutlines(); return; }
    if (this.countries) queueMicrotask(() => { if (this.layers.has(layer)) layer.fire('countries',{countries:this.countries}); });
    if (this.worker) return;
    try {
      this.worker = new Worker('./atlas-worker.js');
      this.worker.onmessage = ({data}) => {
        if (data.ready) {
          this.countries = data.countries;
          for (const l of this.layers) l.fire('countries',{countries:data.countries});
        } else if (data.error) this.fail();
        else {
          const layer = [...this.layers].find(l=>l.pending.has(data.id));
          if (layer) layer.complete(data.id,data.bitmap); else data.bitmap?.close();
        }
      };
      this.worker.onerror = () => this.fail();
    } catch { this.fail(); }
  },
  fail() {
    this.broken = true;
    this.worker?.terminate();
    this.worker = null;
    for (const l of this.layers) l.useOutlines();
  }
};

class AtlasLayer extends L.GridLayer {
  constructor(terrain) {
    super({ maxNativeZoom:11, keepBuffer:2, updateWhenZooming:false, updateInterval:140 });
    this.terrain = terrain;
    this.ratio = window.devicePixelRatio > 1.15 ? 2 : 1;
    this.pending = new Map();
    this.on('tileunload', ({tile}) => {
      if (this.pending.delete(tile.job)) AtlasWorker.worker?.postMessage({cancel:tile.job});
    });
  }

  onAdd(map) {
    AtlasWorker.join(this);
    super.onAdd(map);
  }

  onRemove(map) {
    super.onRemove(map);   // unloads the tiles, which cancels the ones still to draw
    AtlasWorker.layers.delete(this);
    this.pending.clear();
  }

  createTile(c, done) {
    const tile = document.createElement('canvas');
    const ratio = this.ratio;
    tile.width = tile.height = 256 * ratio;
    const id = tile.job = ++AtlasWorker.serial;
    const key = tileKey(c,this.terrain,ratio);
    this.pending.set(id,{tile,c,done,key});
    if (ATLAS_CACHE.has(key)) {
      // Leaflet registers the tile after createTile returns.
      const bitmap = ATLAS_CACHE.get(key);
      ATLAS_CACHE.delete(key);
      ATLAS_CACHE.set(key,bitmap);
      queueMicrotask(() => this.complete(id,bitmap,true));
    } else if (AtlasWorker.worker) {
      AtlasWorker.worker.postMessage({id, x:c.x, y:c.y, z:c.z, terrain:this.terrain, ratio});
    } else this.drawOutline(id);
    return tile;
  }

  complete(id, bitmap, cached=false) {
    const job = this.pending.get(id);
    if (!job) { if (!cached) bitmap?.close(); return; }
    this.pending.delete(id);
    const {tile,done,key} = job;
    if (bitmap) {
      tile.getContext('2d',{alpha:false}).drawImage(bitmap,0,0);
      if (!cached) {
        ATLAS_CACHE.get(key)?.close();
        ATLAS_CACHE.set(key,bitmap);
        // Keep at most 64 MiB of the most recently used map tiles, enough for a few cities.
        while (ATLAS_CACHE.size > 256 / this.ratio ** 2) {
          const first = ATLAS_CACHE.keys().next().value;
          ATLAS_CACHE.get(first).close();
          ATLAS_CACHE.delete(first);
        }
      }
    }
    done(null,tile);
  }

  // Older browsers without worker canvas support can still pan a local map.
  useOutlines() {
    if (this.outlines) return;
    this.outlines = fetch('./world.json').then(r=>r.json()).then(lands=>{
      this.fire('countries',{countries:lands.map(c=>[c.name,...c.label])});
      return lands.map(c=>({box:c.box,path:new Path2D(c.d)}));
    }).catch(()=>{this.fire('unavailable'); return [];});
    for (const id of this.pending.keys()) this.drawOutline(id);
  }

  async drawOutline(id) {
    const lands = await this.outlines;
    const job = this.pending.get(id);
    if (!job) return;
    const {tile,c} = job, ctx = tile.getContext('2d');
    ctx.fillStyle = '#c1dfeb';
    ctx.fillRect(0,0,tile.width,tile.height);
    const k = tile.width * 2**c.z / 36000;
    const x = 18000*k - c.x*tile.width, y = 18000*k - c.y*tile.height;
    ctx.setTransform(k,0,0,-k,x,y);
    ctx.lineWidth = this.ratio/k;
    ctx.fillStyle = '#f6f4e9';
    ctx.strokeStyle = '#bfbfb0';
    for (const {box:[w,s,e,n],path} of lands) {
      if (x+e*k<0 || x+w*k>tile.width || y-s*k<0 || y-n*k>tile.height) continue;
      ctx.fill(path); ctx.stroke(path);
    }
    this.complete(id);
  }
}

// Only the larger towns are needed for map labels. Avoid loading and
// normalising the full search index when someone simply opens the map.
let atlasTowns;
function loadAtlasTowns() {
  if (!atlasTowns) atlasTowns = fetch('./cities-large.txt')
    .then(r=>r.text()).then(text=>text.trim().split('\n').map(line=>{
      const [name,,lat,lng] = line.split('\t');
      return {name, m:mercator(+lat), lng:+lng, type:'town'};
    })).catch(()=>[]);
  return atlasTowns;
}
