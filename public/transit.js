// Mode preferences and transit results belong to this browser, never the trip.
const TRAVEL_MODES = [
  ['driving','car','Driving'], ['walking','walk','Walking'], ['transit','train','Public transport']
];
const modeKey = v => 'trip-planner:mode:' + v.tripId + ':' + v.cur.name;
function preferredMode(v) {
  try {
    const saved = localStorage.getItem(modeKey(v));
    if (TRAVEL_MODES.some(([id])=>id===saved)) return saved;
  } catch {}
  return plain(v.cur.name).split(',')[0] === 'tokyo' && (!v.cur.country || v.cur.country === 'Japan') ? 'transit' : 'driving';
}

// Load the rail graph only for a Japanese transit map. Keep a few results
// across map switches, and discard stale replies when filters change.
const RailPlanner = {
  results:new Map(),
  request({key,points},done) {
    let worker;
    const finish = result => {
      clearTimeout(timer);
      if (worker) worker.onmessage = worker.onerror = null;
      if (result) {
        this.results.set(key,result);
        if (this.results.size>10) this.results.delete(this.results.keys().next().value);
      }
      done(result);
    };
    const timer = setTimeout(()=>{
      try {
        worker = this.worker ||= new Worker('./rail-worker.js');
        worker.onmessage = ({data})=>{
          if (data.id === key) finish({legs:data.legs});
        };
        worker.onerror = ()=>{
          worker.terminate();
          this.worker = null;
          finish(null);
        };
        worker.postMessage({id:key,points});
      } catch { finish(null); }
    },120);
    return ()=>{
      clearTimeout(timer);
      if (worker) { worker.onmessage = worker.onerror = null; worker.postMessage({id:''}); }
    };
  }
};

// Transit timetables are checked one leg at a time, including the trip
// home. Only send the two coordinates if the traveller follows a link.
function transitUrl(from,to) {
  const pos = ([lng,lat]) => lat.toFixed(5)+','+lng.toFixed(5);
  return 'https://www.google.com/maps/dir/?'+new URLSearchParams({
    api:'1', origin:pos(from), destination:pos(to), travelmode:'transit'
  });
}

function transitGuide(stop,shown,plan,loading) {
  const stops = [stop,...shown,stop];
  const legs = plan?.legs || [];
  const matched = legs.filter(Boolean).length;
  const minutes = legs.reduce((total,leg)=>total+(leg?.minutes || 0),0);
  const title = loading ? 'Finding trains…' : !matched ? 'Public transport directions'
    : matched < legs.length ? matched+' of '+legs.length+' legs mapped' : 'About '+travelTime(minutes)+' in transit';
  const label = p => p.pin?.label || p.name;
  return html`<details class="transit-guide" open=${!loading && !matched}>
    <summary><span>${icon('train',16)}${title}</span>${!loading && html`<b>Directions ${icon('down',15)}</b>`}</summary>
    ${matched>0 && html`<p>Rail and walking estimates. Check departures for schedules, buses and service changes.</p>`}
    ${!loading && !matched && html`<p>Open each leg in Google Maps for trains, buses and departure times.</p>`}
    ${stops.slice(1).map((next,i)=>{
      const prev=stops[i], leg=legs[i];
      return html`<div class="transit-leg">
        <strong>${label(prev)} → ${label(next)}</strong>
        ${leg?.segments.map(s=>html`<div class="transit-step">
          ${icon(s.kind === 'walk' ? 'walk' : 'train',15)}
          <span>${s.kind==='walk' ? 'Walk '+localDistance(s.km)+(s.to?' to '+s.to:'') : html`<b>${s.line}</b><br/>${s.from} → ${s.to}`}</span>
        </div>`)}
        <div class="departure">
          <span>${leg ? '≈ '+travelTime(leg.minutes) : !loading && matched>0 ? 'Check connections' : ''}</span>
          <a href=${transitUrl(prev.at,next.at)} target="_blank" rel="noopener noreferrer"
            aria-label=${'Google Maps transit from '+label(prev)+' to '+label(next)}>Departures ${icon('external',14)}</a>
        </div>
      </div>`;
    })}
  </details>`;
}
