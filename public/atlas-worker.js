// Classic worker. All source layers are local. Only finished tile bitmaps cross
// to the UI thread, so panning never has to repaint long SVG paths there.
'use strict';

const TILE = 256;
const OCEAN = '#c1dfeb';
const NORTH = 180 - Math.log(Math.tan(Math.PI / 4 + 44.2 * Math.PI / 360)) * 180 / Math.PI;
const pending = new Map();
let countries, paths, relief, failure, ready = false;

async function load(url) {
  const result = await fetch(url);
  if (!result.ok) throw new Error('Could not load ' + url);
  return result;
}

// Index single polylines once. Otherwise Canvas computes every dash along
// thousands of kilometres of borders for each close-up tile, even offscreen.
// These compact data files use absolute M and relative l/h/v commands.
function lines(data) {
  const parts = [];
  for (const d of data.match(/M[^M]+/g)) {
    let x = 0, y = 0, west = Infinity, north = Infinity, east = -Infinity, south = -Infinity;
    let cmd;
    for (const token of d.match(/[Mlhv]|-?[\d.]+/g)) {
      const n = Number(token);
      if (Number.isNaN(n)) { cmd = token; continue; }
      if (cmd === 'M' || cmd === 'l') { x += n; cmd = 'y'; continue; }
      if (cmd === 'h') x += n;
      else y += n;
      if (cmd === 'y') cmd = 'l';
      west = Math.min(west, x);
      east = Math.max(east, x);
      north = Math.min(north, y);
      south = Math.max(south, y);
    }
    parts.push({west, east, north, south, path: new Path2D(d)});
  }
  return parts;
}

async function init() {
  const world = await load('./world.json').then(r => r.json());
  countries = world.map(({box, d}) => ({box, path: new Path2D(d)}));
  postMessage({ready: true, countries: world.map(c => [c.name, ...c.label])});
}

// Terrain and detail for Iberia. Loaded with the first tile that shows it.
let region;
const waiting = new Map();   // tiles held back until then
const loadRegion = () => region ||= (async () => {
  const image = await load('./relief.webp').then(r => r.blob()).then(blob => createImageBitmap(blob));
  importScripts('./map.js', './geography.js');
  paths = {
    land: new Path2D(LAND), countries: lines(BORDERS),
    rivers: lines(GEOGRAPHY.rivers), lakes: new Path2D(GEOGRAPHY.lakes),
    borders: lines(GEOGRAPHY.borders), roads: lines(GEOGRAPHY.roads),
  };
  relief = image;
})().catch(() => { paths = null; }).finally(() => {
  // Without it, these tiles show the plain world map.
  region.done = true;
  for (const tile of waiting.values()) queue(tile);
  waiting.clear();
});

// world.json is in hundredths of a degree of longitude and Mercator latitude.
function drawWorld(ctx, x, y, z, ratio) {
  const span = 36000 / 2 ** z;
  const left = x * span - 18000, top = 18000 - y * span;
  const scale = TILE * ratio / span;
  const pad = 1.5 * ratio / scale;
  ctx.fillStyle = '#f8f6ec';
  ctx.strokeStyle = '#bfbfb0';
  ctx.lineWidth = ratio / scale;
  ctx.lineJoin = 'round';
  // Some polygons cross the antimeridian. Render their wrapped portions too.
  const shifts = [0];
  if (x === 0) shifts.push(-36000);
  if (x === 2 ** z - 1) shifts.push(36000);
  for (const shift of shifts) {
    ctx.setTransform(scale, 0, 0, -scale, (shift - left) * scale, top * scale);
    for (const {box: [w, s, e, n], path} of countries) {
      if (e + shift < left - pad || w + shift > left + span + pad || s > top + pad || n < top - span - pad) continue;
      ctx.fill(path);
      ctx.stroke(path);
    }
  }
}

// The world overview is too coarse at city zoom. Load the more detailed
// Natural Earth extract only when a visible tile reaches Japan.
let japan;
function drawJapan(ctx, {x,y,z,ratio}) {
  if (z < 7) return false;
  const span = 360 / 2**z, west = x*span-180, north = 180-y*span;
  if (west < 128.6 || west+span > 146 || north > 52 || north-span < 31.5) return false;
  if (!japan) {
    try {
      importScripts('./japan.js');
      japan = Object.fromEntries(Object.entries(JAPAN).map(([name,lines]) =>
        [name,lines.map(([w,s,e,n,d])=>({w,s,e,n,path:new Path2D(d)}))]));
    } catch { return false; }
  }
  const k = TILE / span / 3000, left = (west-137)*3000, top = (north-40)*3000;
  const edge = (TILE+4)/k;
  const draw = (name,colour,width=0) => {
    ctx.strokeStyle = ctx.fillStyle = colour;
    if (width) ctx.lineWidth = width/k;
    for (const {w,s,e,n,path} of japan[name]) {
      if (e<left-4/k || w>left+edge || s>top+4/k || n<top-edge) continue;
      if (width) ctx.stroke(path); else ctx.fill(path);
    }
  };
  ctx.save();
  ctx.setTransform(k*ratio,0,0,-k*ratio,-left*k*ratio,top*k*ratio);
  ctx.lineJoin = ctx.lineCap = 'round';
  draw('land','#f6f5ea');
  draw('land','#aecdd1',1);
  if (z>=9) draw('urban_areas','#e9e9df');
  draw('lakes',OCEAN);
  draw('rivers_lake_centerlines','#a3ccdd',1.5);
  if (z>=9) draw('railroads','#c7c9c4',.85);
  draw('roads','#fff',z>=10 ? 2.8 : 1.8);
  draw('roads','#ebcfa7',z>=10 ? 1.25 : .85);
  ctx.restore();
  return true;
}

// map.js and geography.js use 1000 units per 14.5°, starting at 10.5° W,
// 44.2° N. Keep line weights close to their original size on screen.
function drawRegion(ctx, {x, y, z, terrain, ratio}, bounds) {
  const px = TILE * 2 ** z / 360;
  const k = px * 14.5 / 1000;
  const width = Math.min(1.3, Math.pow(k, .7)) / k;
  const dx = 169.5 * px - x * TILE, dy = NORTH * px - y * TILE;
  const minX = (-dx - 3) / k, maxX = (TILE - dx + 3) / k;
  const minY = (-dy - 3) / k, maxY = (TILE - dy + 3) / k;
  const stroke = (lines, color, size, dash) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = size * width;
    if (dash) ctx.setLineDash(dash.map(d => d * width));
    for (const {path, west, east, north, south} of lines) {
      if (east >= minX && west <= maxX && south >= minY && north <= maxY) ctx.stroke(path);
    }
    if (dash) ctx.setLineDash([]);
  };
  ctx.save();
  ctx.setTransform(k * ratio, 0, 0, k * ratio, dx * ratio, dy * ratio);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.fillStyle = '#f8f6ec';
  ctx.fill(paths.land);
  ctx.strokeStyle = '#afd0d2';
  ctx.lineWidth = 3 * width;
  ctx.stroke(paths.land);
  ctx.clip(paths.land);
  if (terrain) {
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(relief, ...bounds);
    ctx.restore();
  }
  stroke(paths.rivers, 'rgba(152,201,212,.8)', .95);
  ctx.fillStyle = '#9dc8d9';
  ctx.fill(paths.lakes);
  stroke(paths.borders, 'rgba(189,187,169,.7)', .82, [3, 2]);
  stroke(paths.roads, 'rgba(255,255,255,.8)', 2.8);
  stroke(paths.roads, 'rgba(233,206,171,.86)', 1.25);
  stroke(paths.countries, '#fff', 3);
  stroke(paths.countries, '#acaaa0', 1.6, [5, 3]);
  ctx.restore();
}

function surface(size) {
  const ctx = new OffscreenCanvas(size, size).getContext('2d');
  ctx.fillStyle = OCEAN;
  ctx.fillRect(0, 0, size, size);
  return ctx;
}

// Returns nothing for a tile that has to wait.
function renderTile(tile) {
  const {x, y, z, ratio} = tile;
  const size = TILE * ratio;
  const ctx = surface(size);
  if (drawJapan(ctx,tile)) return ctx.canvas.transferToImageBitmap();
  // The relief image spans XYZ tiles [58,69) × [44,53) at zoom 7.
  // Fade the outer strip onto the world layer so neither dataset has a
  // hard rectangular edge, even when a tile straddles the boundary.
  const unit = size * 2 ** (z - 7);
  const left = 58 * unit - x * size, top = 44 * unit - y * size;
  const bounds = [left, top, 11 * unit, 9 * unit];
  const right = left + bounds[2], bottom = top + bounds[3];
  const detailed = z >= 5 && left < size && top < size && right > 0 && bottom > 0;
  if (detailed && !region?.done) { loadRegion(); return null; }
  const inner = detailed && paths && Math.min(-left, -top, right - size, bottom - size) >= unit / 2;
  if (inner) {
    drawRegion(ctx, tile, bounds);
  } else {
    drawWorld(ctx, x, y, z, ratio);
    if (detailed && paths) {
      const region = surface(size);
      drawRegion(region, tile, bounds);
      region.globalCompositeOperation = 'destination-in';
      for (const [a, b, horizontal] of [[left, right, true], [top, bottom, false]]) {
        if (a <= -unit / 2 && b >= size + unit / 2) continue;
        const gradient = horizontal ? region.createLinearGradient(a, 0, b, 0) : region.createLinearGradient(0, a, 0, b);
        const fade = unit / (2 * (b - a));
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(fade, '#000');
        gradient.addColorStop(1 - fade, '#000');
        gradient.addColorStop(1, 'transparent');
        region.fillStyle = gradient;
        region.fillRect(0, 0, size, size);
      }
      ctx.resetTransform();
      ctx.drawImage(region.canvas, 0, 0);
    }
  }
  return ctx.canvas.transferToImageBitmap();
}

// Give cancellations a chance to run between tiles without the delay of
// nested setTimeout calls. Leaflet requests the most central tiles first.
const tasks = new MessageChannel();
tasks.port1.onmessage = () => {
  if (!pending.size) return;
  const [id, tile] = pending.entries().next().value;
  pending.delete(id);
  try {
    if (failure) throw failure;
    const bitmap = renderTile(tile);
    if (bitmap) postMessage({id, bitmap}, [bitmap]); else waiting.set(id, tile);
  } catch (error) {
    postMessage({id, error: error.message || String(error)});
  }
  if (pending.size) tasks.port2.postMessage(null);
};
self.onmessage = ({data}) => {
  if ('cancel' in data) {
    pending.delete(data.cancel);
    waiting.delete(data.cancel);
    return;
  }
  queue(data);
};
function queue(tile) {
  if (ready && !pending.size) tasks.port2.postMessage(null);
  pending.set(tile.id, tile);
}
init().catch(error => { failure = error; }).finally(() => {
  ready = true;
  if (pending.size) tasks.port2.postMessage(null);
});
