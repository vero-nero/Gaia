// Estimate trips from static rail geometry in a background worker.
'use strict';
importScripts('./roads.js', './rail-jp.js');

const { lines, nodes, edges } = RAIL_JP;
const stations = nodes.map(([lng,lat,line,name], id) => ({ id, at:[lng,lat], line, name, links:[] }));
const distance = (a,b) => 111.2 * Math.hypot((a[0]-b[0])*Math.cos((a[1]+b[1])*Math.PI/360), a[1]-b[1]);
const boarding = 4; // Estimated minutes to reach a platform and wait for a train.

function walk(from,to) {
  const km = distance(from.at,to.at)*1.2; // Allow for paths that don't run directly between points.
  return {from,to,km,minutes:km*60/4.8};
}

for (const [a,b,km,shape] of edges) {
  const from = stations[a], to = stations[b];
  const minutes = 60*km/lines[from.line][1];
  from.links.push({from,to,km,minutes,shape,reverse:false});
  to.links.push({from:to,to:from,km,minutes,shape,reverse:true});
}

// Only named stations allow boarding and transfers. In Japan each .01°
// cell spans at least 750 m, so only a small neighbourhood needs scanning.
const grid = new Map();
function nearby([lng,lat],radius) {
  const x = Math.floor(lng*100), y = Math.floor(lat*100);
  const cells = Math.ceil(radius/.75), result = [];
  for (let i=x-cells; i<=x+cells; i++) {
    for (let j=y-cells; j<=y+cells; j++) {
      const bucket = grid.get(i*10000+j);
      if (bucket) for (const s of bucket) if (distance([lng,lat],s.at)<=radius) result.push(s);
    }
  }
  return result;
}
for (const s of stations) {
  if (!s.name) continue;
  for (const other of nearby(s.at,.65)) {
    if (s.line === other.line || (s.name !== other.name && distance(s.at,other.at)>.35)) continue;
    s.links.push(walk(s,other));
    other.links.push(walk(other,s));
  }
  const key = Math.floor(s.at[0]*100)*10000+Math.floor(s.at[1]*100);
  if (!grid.has(key)) grid.set(key,[]);
  grid.get(key).push(s);
}

// Binary min-heap of tentative arrivals, ordered by elapsed minutes.
function push(heap,item) {
  let i = heap.length;
  while (i>0) {
    const parent = (i-1)>>1;
    if (heap[parent].time <= item.time) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = item;
}
function pop(heap) {
  const first = heap[0], last = heap.pop();
  if (!heap.length) return first;
  let i = 0;
  while (2*i+1 < heap.length) {
    let child = 2*i+1;
    if (child+1 < heap.length && heap[child+1].time < heap[child].time) child++;
    if (last.time <= heap[child].time) break;
    heap[i] = heap[child];
    i = child;
  }
  heap[i] = last;
  return first;
}

// Decode only the winning track sections. Group a ride into one segment
// even if it runs through several junctions and intermediate stations.
function itinerary(arrival) {
  const steps = [], segments = [];
  for (let step=arrival; step; step=step.prev) steps.push(step.link);
  let ride = null;
  for (const link of steps.reverse()) {
    const {from,to,km,minutes,shape,reverse} = link;
    if (shape == null) {
      ride = null;
      if (km>.01 || steps.length===1) segments.push({kind:'walk',line:'',from:from.name,to:to.name,
        points:[from.at,to.at],km,minutes});
      continue;
    }
    if (!ride) {
      ride = {kind:'rail',line:lines[from.line][0],from:from.name,to:'',points:[from.at],km:0,minutes:boarding};
      segments.push(ride);
    }
    const points = unpackLine(shape);
    if (reverse) points.reverse();
    for (const p of [...points,to.at]) {
      const last = ride.points.at(-1);
      if (p[0] !== last[0] || p[1] !== last[1]) ride.points.push(p);
    }
    ride.to = to.name;
    ride.km += km;
    ride.minutes += minutes;
  }
  for (const segment of segments) segment.minutes = Math.round(segment.minutes);
  return {minutes:Math.round(arrival.time),segments};
}

function plan(start,end) {
  const origin = {at:start,name:''}, destination = {at:end,name:''};
  const direct = walk(origin,destination);
  let best = distance(start,end)<=1.5 ? {time:direct.minutes,link:direct} : null;
  const exits = new Map(nearby(end,2).map(s=>[s.id,walk(s,destination)]));
  // Dijkstra keeps arrivals by foot and train distinct. After walking to a
  // station, the next step must board a train, never chain walks across town.
  const heap = [], times = new Float64Array(stations.length*2).fill(Infinity);
  function offer(link,prev) {
    const rail = link.shape != null;
    const key = 2*link.to.id + (rail ? 1 : 0);
    const time = (prev?.time || 0) + link.minutes + (rail && prev?.link.shape == null ? boarding : 0);
    if (time >= times[key] || best && time >= best.time) return;
    times[key] = time;
    push(heap,{time,key,link,prev});
  }
  if (exits.size) for (const s of nearby(start,2)) offer(walk(origin,s),null);
  while (heap.length) {
    const step = pop(heap);
    if (best && step.time >= best.time) break;
    if (step.time !== times[step.key]) continue;
    const station = step.link.to;
    const exit = step.link.shape != null && exits.get(station.id);
    if (exit && (!best || step.time+exit.minutes < best.time)) {
      best = {time:step.time+exit.minutes,link:exit,prev:step};
    }
    for (const next of station.links) {
      if (next.shape == null && step.link.shape == null) continue;
      if (next.to !== step.link.from) offer(next,step);
    }
  }
  return best && itinerary(best);
}

// Only the latest route matters. Look for a newer one between legs.
let latest;
self.onmessage = async ({data:{id,points=[]}}) => {
  latest = id;
  const legs = [];
  for (let i=1; i<points.length; i++) {
    legs.push(plan(points[i-1],points[i]));
    await new Promise(next=>setTimeout(next));
    if (latest !== id) return;
  }
  if (id) self.postMessage({id,legs});
};
