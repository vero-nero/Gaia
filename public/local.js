// A local map is a view of one overnight stop. Only explicit pins and their
// order are saved. The calendar remains the source of dates for scheduled plans.
const LOCAL_RADIUS = 20;
const travelTime = minutes => {
  const h = Math.floor(minutes/60), m = minutes%60;
  return h ? h+' h'+(m ? ' '+m+' min' : '') : Math.max(1,m)+' min';
};
const goodPoint = at => Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)
  && Math.abs(at[0]) <= 180 && Math.abs(at[1]) <= 90;

// The itinerary rounds to the nearest 10 km. Keep metre-level precision here.
const localKm = (a,b) => {
  const rad = Math.PI / 180;
  const h = Math.sin((b[1]-a[1])*rad/2)**2 + Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2;
  return 12742 * Math.asin(Math.min(1,Math.sqrt(h)));
};
const localDistance = km => km < 1 ? Math.round(km*1000)+' m' : (km < 10 ? km.toFixed(1) : Math.round(km))+' km';
const loopKm = (base,points) => {
  let total = 0, last = base;
  for (const p of points) { total += localKm(last,p.at); last = p.at; }
  return total + localKm(last,base);
};

// Try reversing sections of the loop to uncross detours (bounded 2-opt).
// The base stays fixed. Every accepted change shortens the visible route.
function shorterLoop(base,points) {
  const result = points.slice();
  let budget = 50000;
  for (let pass=0; pass<10; pass++) {
    let improved = false;
    for (let i=0; i<result.length-1; i++) {
      for (let j=i+1; j<result.length; j++) {
        if (!budget--) return result;
        const a = result[i-1]?.at || base, b = result[i].at;
        const c = result[j].at, d = result[j+1]?.at || base;
        if (localKm(a,c)+localKm(b,d)+.001 >= localKm(a,b)+localKm(c,d)) continue;
        for (let x=i,y=j; x<y; x++,y--) [result[x],result[y]] = [result[y],result[x]];
        improved = true;
      }
    }
    if (!improved) break;
  }
  return result;
}

function localPlaces(stop,ideas) {
  const byName = new Map();
  const entry = name => {
    const key = plain(name.trim());
    if (!byName.has(key)) byName.set(key,{name,key});
    return byName.get(key);
  };
  for (const pin of stop.locations) {
    if (pin && typeof pin.name === 'string' && pin.name.trim() && goodPoint(pin.at)) entry(pin.name).pin = pin;
  }
  for (const plan of stop.plans) entry(plan.name).plan = plan;
  for (const idea of ideas) entry(idea.name).idea = idea;
  return [...byName.values()].map(item => {
    const {pin,plan,idea} = item;
    const link = typeof idea?.link === 'string' && readSpot(idea.link);
    const at = pin?.at || link?.at;
    const day = plan?.day ?? (Number.isInteger(pin?.day) ? String(Math.min(stop.nights, Math.max(0,pin.day))) : '');
    return {...item,at,day,km:at ? localKm(stop.at,at) : null};
  });
}
function localSubset(places,area,day,query) {
  const text = plain(query.trim());
  return places.filter(p => (area === 'all' || p.at && (area === 'near' ? p.km <= LOCAL_RADIUS : p.km > LOCAL_RADIUS))
    && (day === 'all' || p.day === day)
    && (!text || plain([p.name,p.pin?.label,p.pin?.note,p.idea?.area].join(' ')).includes(text)));
}
// Keep hidden pins in their slots when reordering a filtered subset. Pins
// from links are materialised only when explicitly saved or reordered.
function reorderedPins(places,ordered) {
  const moving = new Set(ordered.map(p=>p.key));
  let i = 0;
  return places.filter(p=>p.pin || moving.has(p.key)).map(p=>{
    if (!moving.has(p.key)) return p.pin;
    const next = ordered[i++];
    return next.pin || {name:next.name, at:next.at};
  });
}

class LocationEditor extends window.htmPreact.Component {
  componentDidMount() {
    this.base.showModal();
    this.base.querySelector('#local-search, #local-name')?.focus();
  }
  componentWillUnmount() { this.base.close(); }
  render({draft,stop,update,close,drop,save,remove,places}) {
    const {item,name,at,day,note,search} = draft;
    const fixed = !!(item?.idea || item?.plan);
    const duplicate = places.some(p=>p !== item && p.key !== item?.key && p.key === plain(name.trim()));
    const choose = p => update({at:p.at, name:name || p.name, search:false, moved:true});
    const label = item?.at ? 'Edit place' : item ? 'Locate place' : 'Add place';
    return html`<dialog class="panel location-editor" aria-labelledby="local-title"
      onCancel=${e=>{e.preventDefault(); close();}} onClick=${e=>{if(e.target === e.currentTarget) close();}}>
      <form class="panel-inner" onSubmit=${e=>{e.preventDefault(); if(at && name.trim() && !duplicate && !search) save();}}>
        <div class="panel-head"><h2 id="local-title">${label}</h2><button class="icon-btn" type="button" aria-label="Close" onClick=${close}>${icon('close',22)}</button></div>
        <div class="stop-meta">${stopNumber(stop)} ${stop.name} · Local map</div>
        ${search ? html`
          ${item && html`<strong>${item.name}</strong>`}
          <div class="ask"><label for="local-search">Town, coordinates or full Google Maps link</label>
            <${PlaceSearch} id="local-search" label="Find a local place" hint="Search towns or paste a link" taken=${[]} onPick=${choose}/>
          </div>
          <button type="button" class="btn" onClick=${drop}>${icon('pin')} Drop a pin on the map</button>
          ${at && html`<button class="text-btn" type="button" onClick=${()=>update({search:false})}>Keep current position</button>`}
        ` : html`
          <label>Place name<input id="local-name" required maxlength="160" readonly=${fixed} value=${name} onInput=${e=>update({name:e.target.value})}/></label>
          ${duplicate && html`<p role="alert">This place is already on the list. Choose another name or edit the existing pin.</p>`}
          <div class="buttons pin-position"><span>
            ${!draft.moved && item?.pin?.label && html`<b>${item.pin.approximate ? 'Near ' : ''}${item.pin.label}</b>`}
            ${at[1].toFixed(5)}, ${at[0].toFixed(5)}
            ${!draft.moved && /^https:\/\//.test(item?.pin?.source || '') && html`<a href=${item.pin.source} target="_blank" rel="noopener noreferrer">Pin source</a>`}
          </span><button type="button" class="btn" onClick=${()=>update({search:true})}>${icon('pin',16)} Move pin</button></div>
          ${item?.plan ? html`<p>Planned for ${item.plan.dayText} in Things to do.</p>` : html`
            <label>Map day<select value=${day} onChange=${e=>update({day:e.target.value})}>
              <option value="">Any day</option>${stop.dayOptions.map(d=>html`<option value=${d.v}>${d.t}</option>`)}
            </select></label>`}
          <label>Map note<input maxlength="240" placeholder="Optional" value=${note} onInput=${e=>update({note:e.target.value})}/></label>
          <div class="buttons">
            ${item?.pin ? html`<button type="button" class="text-btn danger-text" onClick=${remove}>${icon('trash',16)} Remove pin</button>` : html`<button type="button" class="text-btn" onClick=${close}>Cancel</button>`}
            <button type="submit" class="btn primary" disabled=${duplicate || !name.trim()}>${item?.at ? 'Save changes' : 'Add to map'}</button>
          </div>
        `}
      </form>
    </dialog>`;
  }
}

// Filters, hidden pins and the selected place of the last cities, ready for when you return.
const CITIES = new Map();
const cityId = v => v.tripId+'-'+v.cur.name;

class LocalMap extends window.htmPreact.Component {
  static getDerivedStateFromProps({v},state) {
    const id = cityId(v);
    if (state.id === id) return null;
    if (state.id) keepRecent(CITIES,state.id,{...state});   // a copy, as Preact reuses this object
    return {...LocalMap.fresh(v),...CITIES.get(id),id,mode:preferredMode(v),failedRoute:'',draft:null,dropping:false,notice:''};
  }
  static fresh(v) {
    const places = localPlaces(v.cur,v.localIdeas);
    // Keep an outlying excursion from pushing all of a city's pins together.
    const nearby = places.some(p=>p.at && p.km <= LOCAL_RADIUS) && places.some(p=>p.km > 100);
    return {area:nearby ? 'near' : 'all', day:'all', query:'', hidden:new Set(), selected:null, route:true};
  }
  componentDidMount() {
    this.cancel = e => { if (e.key === 'Escape' && this.state.dropping) this.setState({dropping:false}); };
    document.addEventListener('keydown',this.cancel);
    this.retry = () => {
      if (this.loop.key && this.loop.key === this.state.failedRoute) {
        this.activeKey = '';
        this.setState({failedRoute:''});
      }
    };
    window.addEventListener('online',this.retry);
    this.syncRoute();
  }
  componentDidUpdate() { this.syncRoute(); }
  componentWillUnmount() {
    keepRecent(CITIES,this.state.id,this.state);
    this.cancelRoute?.();
    window.removeEventListener('online',this.retry);
    document.removeEventListener('keydown',this.cancel);
  }
  syncRoute() {
    const {key,road,mode} = this.loop;
    if (key === this.activeKey) return;
    this.cancelRoute?.();
    this.activeKey = key;
    if (!key || road) return;
    const router = mode==='transit' ? RailPlanner : LocalRoads;
    this.cancelRoute = router.request(this.loop,result => {
      if (this.activeKey !== key) return;
      this.cancelRoute = null;
      this.setState({failedRoute:result ? '' : key});
    });
  }
  chooseMode(mode) {
    try { localStorage.setItem(modeKey(this.props.v),mode); } catch {}
    this.setState({mode,failedRoute:'',notice:''});
  }
  edit(item) {
    const {day} = this.state;
    const draft = {item, at:item?.at, search:!item?.at, name:item?.name || '', note:item?.pin?.note || '',
      day:item?.day ?? (day === 'all' ? '' : day)};
    this.setState({draft,notice:''});
  }
  save(stop,places) {
    const {draft,hidden,area,day,query} = this.state;
    const {item,at,note,moved} = draft;
    const name = draft.name.trim();
    const pin = {...(!moved && item?.pin),name,at};
    if (note.trim()) pin.note = note.trim(); else delete pin.note;
    if (!item?.plan) {
      if (draft.day === '') delete pin.day; else pin.day = Number(draft.day);
    }
    const pins = places.filter(p=>p.pin).map(p=>p.key === item?.key ? pin : p.pin);
    if (!item?.pin) pins.push(pin);
    stop.setLocations(pins);
    const key = plain(name), shown = new Set(hidden);
    shown.delete(item?.key); shown.delete(key);
    const updated = localPlaces({...stop,locations:pins},this.props.v.localIdeas);
    const filteredOut = !localSubset(updated,area,day,query).some(p=>p.key === key);
    this.setState({draft:null, hidden:shown, selected:key, ...(filteredOut && {area:'all', day:'all', query:''})},
      ()=>this.reveal(key));
  }
  reveal(key) {
    this.base.querySelector('.local-item.selected')?.scrollIntoView({block:'nearest'});
  }
  select(p,zoom) {
    this.setState({selected:p.key},()=>{
      if (zoom) this.routeMap.focusPlace(p.key);
      this.reveal(p.key);
    });
  }
  render({v},{area,day,query,hidden,selected,route,mode,draft,dropping,notice}) {
    const stop = v.cur;
    const places = localPlaces(stop,v.localIdeas);
    if (!stop.dayOptions.some(d=>d.v === day) && day !== '') day = 'all';
    const filtered = localSubset(places,area,day,query);
    const rows = filtered.filter(p=>p.at), missing = filtered.filter(p=>!p.at);
    const shown = rows.filter(p=>!hidden.has(p.key));
    const numbers = new Map(shown.map((p,i)=>[p.key,i+1]));
    const path = route && shown.length ? LocalRoads.path(stop.at,shown) : '';
    const transit = mode==='transit', walking = mode==='walking';
    const railAvailable = stop.country==='Japan' || (!stop.country && stop.at[0]>=128 && stop.at[0]<146 && stop.at[1]>=30 && stop.at[1]<46);
    // Keep existing driving entries valid, and isolate each other profile.
    const key = !path || transit && !railAvailable ? '' : mode==='driving' ? path : mode+':'+path;
    const road = key && (transit ? RailPlanner.results.get(key) : LocalRoads.get(key));
    const failed = !road && key && this.state.failedRoute === key;
    const total = loopKm(stop.at,shown);
    this.loop = {mode,key,path,km:total,road,points:transit && [stop.at,...shown.map(p=>p.at),stop.at]};
    const filter = change => this.setState({...change,selected:null,notice:''});
    const toggle = key => {
      const next = new Set(hidden);
      if (next.has(key)) next.delete(key); else next.add(key);
      filter({hidden:next});
    };
    const reset = () => filter({area:'all',day:'all',query:'',hidden:new Set()});
    const move = (i,step) => {
      const next = shown.slice();
      [next[i],next[i+step]] = [next[i+step],next[i]];
      stop.setLocations(reorderedPins(places,next));
      this.setState({selected:shown[i].key,notice:''},()=>this.reveal(shown[i].key));
    };
    const shorten = () => {
      const next = shorterLoop(stop.at,shown);
      const saved = total - loopKm(stop.at,next);
      if (saved > 0) stop.setLocations(reorderedPins(places,next));
      this.setState({notice:saved > 0 ? 'Reordered by straight-line distance' : 'No shorter straight-line order found'});
    };
    const onDrop = dropping ? at => this.setState({dropping:false,draft:{...draft,at,search:false,moved:true}}) : null;
    const base = {name:'',label:stop.name,country:stop.country,at:stop.at,bg:'#243c48',range:'Base · Edit stop',pick:()=>stop.pick('stop')};
    const stops = [base,...shown.map((p,i)=>({
      name:p.key,label:p.pin?.label || p.name,n:i+1,range:p.name,at:p.at,bg:'#137c70',sel:selected === p.key,
      pick:()=>this.select(p,false)
    }))];
    const map = {local:true,id:cityId(v),stops,onlyOne:!shown.length,showRoute:route,mode,road,onDrop,back:v.go('map'),cancelDrop:()=>this.setState({dropping:false})};
    const count = places.filter(p=>p.at).length;
    const near = places.filter(p=>p.at && p.km<=LOCAL_RADIUS).length;
    return html`<main class="local-map">
      <aside class="local-side" aria-label=${stop.name+' places'}>
        <div class="local-heading">
          <div class="local-title">
            <div class="local-city">
              <div class="local-meta">Local map <i></i> ${stop.range}</div>
              <h1>${stop.name} ${icon('down',19)}
                <select aria-label="Switch local map" value=${stop.name} onChange=${e=>v.stops.find(s=>s.name === e.target.value)?.openMap()}>
                  ${v.stops.map(s=>html`<option value=${s.name}>${s.name}</option>`)}
                </select>
              </h1>
            </div>
            <button class="btn primary" disabled=${dropping} onClick=${()=>this.edit(null)}>${icon('plus',17)} Add place</button>
          </div>
          <div class="local-filters">
            <label>${icon('search',17)}<input type="search" aria-label="Filter places" placeholder="Filter places" value=${query} onInput=${e=>filter({query:e.target.value})}/></label>
            <select aria-label="Filter by day" value=${day} onChange=${e=>filter({day:e.target.value})}>
              <option value="all">All days</option><option value="">Unscheduled</option>
              ${stop.dayOptions.map(d=>html`<option value=${d.v}>${d.t}</option>`)}
            </select>
          </div>
          <div class="area-tabs" role="group" aria-label="Distance from base">
            ${[['all','All',places.length,'All places and ideas'],['near','Nearby',near,'Within 20 km'],['far','Day trips',count-near,'More than 20 km']].map(([id,label,n,title])=>html`
              <button title=${title} aria-pressed=${area===id} onClick=${()=>filter({area:id})}>${label} <small>${n}</small></button>`)}
          </div>
        </div>
        <div class="local-scroll" key=${cityId(v)}>
          <div class="travel-modes" role="group" aria-label="Travel mode">
            ${TRAVEL_MODES.map(([id,glyph,label])=>html`<button key=${id} aria-pressed=${mode===id} onClick=${()=>this.chooseMode(id)}>${icon(glyph,16)}${label}</button>`)}
          </div>
          <div class="local-controls">
            <button class="route-toggle" aria-pressed=${route} onClick=${()=>this.setState({route:!route,notice:''})}><i></i> Round trip</button>
            ${route && shown.length > 2 && html`<button class="shorten" title="Try a shorter order using straight-line distances" onClick=${shorten}>${icon('route',16)} Shorten route</button>`}
            ${hidden.size > 0 && html`<button class="show-pins" onClick=${()=>filter({hidden:new Set()})}>Show all</button>`}
          </div>
          ${path && html`<div class="route-summary">
            ${transit ? transitGuide(stop,shown,road,key && !road && !failed)
              : road ? html`<span class="drive-summary" role="status">${icon(walking?'walk':'car',16)} ${localDistance(road.km)} · ${travelTime(road.minutes)} ${mode}</span>`
              : failed ? html`${walking?'Walk':'Drive'} unavailable · ${localDistance(total)} straight line`
              : html`${walking?'Finding walking paths…':'Finding roads…'} · ${localDistance(total)} straight line`}
            ${failed && html`<button onClick=${this.retry}>Retry</button>`}
            ${notice && html`<div>${notice}</div>`}
          </div>`}
          <ol class=${'local-list'+(route?' connected':'')}>
            ${rows.map(p=>{
              const n = numbers.get(p.key), active = selected === p.key, muted = !n;
              const info = [p.day !== '' && stop.dayOptions[Number(p.day)]?.t, localDistance(p.km), p.pin?.approximate && 'Near '+p.pin.label].filter(Boolean).join(' · ');
              return html`<li key=${p.key} class=${'local-item'+(active?' selected':'')+(muted?' muted':'')}>
                <button class="local-focus" onClick=${()=>muted ? toggle(p.key) : this.select(p,true)} title=${muted ? 'Show on map' : 'Zoom to place · Straight-line distance from '+stop.name}>
                  <b>${n || '–'}</b><span><strong>${p.name}</strong><small>${info}</small>
                  ${p.pin?.note && html`<small>${p.pin.note}</small>`}</span>
                </button>
                ${route && n && shown.length>1 && html`<div class="pin-sort">
                  ${[-1,1].map(step=>html`<button aria-label=${'Move '+p.name+(step<0?' earlier':' later')} title=${step<0?'Move earlier':'Move later'} disabled=${n+step<1 || n+step>shown.length} onClick=${()=>move(n-1,step)}>${icon(step<0?'up':'down',15)}</button>`)}
                </div>`}
                <button class="icon-btn" title="Edit place" aria-label=${'Edit '+p.name} onClick=${()=>this.edit(p)}>${icon('edit',16)}</button>
                ${eye(muted,p.name,()=>toggle(p.key))}
              </li>`;
            })}
          </ol>
          ${missing.length>0 && html`<h2 class="no-pin">Needs a pin</h2>${missing.map(p=>html`<button class="locate-place" key=${p.key} onClick=${()=>this.edit(p)}>
            <span>${p.name}</span>${icon('pin',16)} Locate</button>`)}`}
          ${!filtered.length && html`<div class="local-empty">${icon('map',28)}
            ${places.length ? html`<strong>No matching places</strong><button class="text-btn" onClick=${reset}>Clear filters</button>`
            : html`<strong>Where will you go from ${stop.name}?</strong><p>Add a place or a day trip here. Your overnight stops and dates stay the same.</p>`}
          </div>`}
        </div>
        <div class="local-foot"><button onClick=${()=>stop.pick('stop')}>${icon('bed',18)} Edit stay</button><button onClick=${v.go('todo')}>${icon('todo',17)} Things to do ${icon('arrow',15)}</button></div>
      </aside>
      <${RouteMap} ref=${r=>{this.routeMap=r;}} v=${map}/>
      ${draft && !dropping && html`<${LocationEditor} draft=${draft} stop=${stop} places=${places}
        update=${change=>this.setState({draft:{...draft,...change}})} close=${()=>this.setState({draft:null})}
        drop=${()=>this.setState({dropping:true},()=>this.routeMap.base.querySelector('.pan').focus())}
        save=${()=>this.save(stop,places)} remove=${()=>{
          stop.setLocations(stop.locations.filter(p=>plain(p.name.trim())!==draft.item.key));
          const next = new Set(hidden); next.delete(draft.item.key);
          filter({draft:null,hidden:next});
        }}/>`}
    </main>`;
  }
}
