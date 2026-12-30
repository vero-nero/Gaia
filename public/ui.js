// Shared controls, itinerary and editors. The planner state lives in app.js.
const glyphs = {
  walk: 'M15 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 0 1 15 4ZM5 13l1-4 5-2 4 5 4 1M11 7l-1 7 5 2 2 6M10 14l-2 5-4 2',
  external: 'M13 4h7v7m0-7L10 14M9 5H5q-1 0-1 1v13q0 1 1 1h13q1 0 1-1v-5',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
  back: 'M20 12H4m7-7-7 7 7 7',
  route: 'M3 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0ZM16 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0ZM8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9',
  map: 'M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zM9 3v15.5M15 5.5V21',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 14h.1m3.9 0h.1m3.9 0h.1M8 17.5h.1m3.9 0h.1',
  ideas: 'M9 17c0-3-4-3.5-4-8a7 7 0 1 1 14 0c0 4.5-4 5-4 8ZM10 21h4M12 17v-6m-2-2 2 2 2-2',
  todo: 'M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0ZM9.1 10l2 2 3.8-4',
  bookings: 'M4 5h16q1 0 1 1v4a2 2 0 0 0 0 4v4q0 1-1 1H4q-1 0-1-1v-4a2 2 0 0 0 0-4V6q0-1 1-1ZM15 5v2m0 4v2m0 4v2',
  wallet: 'M4 7V6a2 2 0 0 1 1.6-2l11-1.6q1.4-.2 1.4 1.3V7M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V8q0-1 2-1ZM21 11h-4a2.5 2.5 0 1 0 0 5h4',
  trips: 'M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM8.5 20V5q0-2 1.5-2h4q1.5 0 1.5 2v15',
  stops: 'M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4',
  chevron: 'm9 6 6 6-6 6', down: 'm6 9 6 6 6-6', up: 'm6 15 6-6 6 6',
  arrow: 'M4 12h16m-7-7 7 7-7 7', undo:'M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2',
  saved: 'M8 18H6a4.5 4.5 0 0 1-.7-8.9A7 7 0 0 1 18.9 9 4.6 4.6 0 0 1 19 18h-1M8.5 13l2.4 2.4 4.7-5',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'm4 12 5 5 11-11', close:'M6 6l12 12M6 18 18 6',
  edit: 'M14 5.5 18.5 10M4 20l5.5-1.5L20 8q1.5-1.5 0-3l-1-1q-1.5-1.5-3 0L5.5 14.5Z',
  plane: 'm2.5 14.5 2-2L9 14l4-4L6.5 5l2-2 8.5 3 2-2q3-3 3 0 0 1-1.5 2.5l-2.5 2.5 3 8.5-2 2-5-6.5-4 4 1.5 4.5-2 1.5-2.8-5.7Z',
  train: 'M8 3h8q3 0 3 3v9q0 3-3 3H8q-3 0-3-3V6q0-3 3-3Zm-3 8h14M5 6.5h14M8 14.5h.5m7 0h.5M8 18l-3 3m11-3 3 3m-12-1h10',
  bus: 'M7 3h10q3 0 3 3v11q0 2-2 2H6q-2 0-2-2V6q0-3 3-3ZM4 7h16M4 13h16M7 16h1m8 0h1M6 19v2m12-2v2M2 9v2m20-2v2',
  ferry: 'M3 14.5 12 11l9 3.5-2.5 5h-13ZM6.5 13V7h11v6M12 7V3.5M3 21.5q2.2-1.4 4.5 0t4.5 0 4.5 0 4.5 0',
  car: 'M5 10l2-5h10l2 5M3 13q0-3 2-3h14q2 0 2 3v5H3ZM6 18v2m12-2v2M6 14h2m8 0h2',
  moon: 'M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z',
  more:'M5 12h.3M12 12h.3M19 12h.3',trash:'M3 6h18m-13 0V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  pin:'M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5', layers:'m2 8 10-5 10 5-10 5Zm0 4 10 5 10-5M2 16l10 5 10-5',
  print: 'M6 9V3h12v6M6 17H4q-2 0-2-2v-4q0-2 2-2h16q2 0 2 2v4q0 2-2 2h-2M6 14h12v7H6zM17 11.5h1',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  bed: 'M3 5v15m18 0v-8q0-2-2-2h-7v6M3 16h18M6 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  eye:'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  'eye-off':'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM4 20 20 4',
  rain:'M6 14a4 4 0 0 1-.3-8 6.5 6.5 0 0 1 12 .5A4 4 0 0 1 18 14m-10 2-1 4m6-4-1 4m6-4-1 4',
};
glyphs.ticket = glyphs.bookings;
glyphs.budget = glyphs.wallet;
const icon = (name, size = 18) => html`<svg aria-hidden="true" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width=${name === 'more' ? 3.6 : 1.8} stroke-linejoin="round" stroke-linecap="round"><path d=${glyphs[name]} /></svg>`;
const photo = name => ['Porto','Lisbon','Seville','Granada','Barcelona'].includes(name) ? './photos/' + name.toLowerCase() + '.jpg' : null;
const transport = leg => /train|rail|metro/i.test(leg) ? 'train' : /bus|coach/i.test(leg) ? 'bus' : /flight|plane|fly/i.test(leg) ? 'plane' : /ferry|boat/i.test(leg) ? 'ferry' : 'car';
const legLabel = leg => leg.replace(', travel open', '').replace(', ', ' · ').replace(/(\d) h\s?(\d+)?/, (_, h, m) => h + 'h' + (m ? ' ' + m + 'm' : ''));
const stopNumber = s => html`<span class="stop-number" style=${{background:s.bg}}>${s.n}</span>`;
const brand = () => html`<div class="brand"><img src="./gaia.svg" width="36" height="36" alt=""/>Gaia</div>`;

const header = v => html`<header class="top">
  <div class="brand-group">${brand()}<i></i>
    <button class="trip-switch" aria-haspopup="dialog" aria-label="My trips" onClick=${v.show('trips')}>${icon('trips',19)}<span class="wide-title">My trips</span><span class="short-title">${v.title || 'My trips'}</span> ${icon('down',15)}</button>
  </div>
  <nav class="tabs" aria-label="Trip views">${v.modes.map(m => html`
    <button key=${m.id} onClick=${m.pick} aria-pressed=${m.on} aria-label=${m.label}>${icon(m.id,19)}${v.narrow && m.id === 'todo' ? 'Plans' : m.label}</button>`)}
  </nav>
  <div class="actions">
    <button class=${'save' + (v.saveBad ? ' error' : '')} aria-live="polite" onClick=${v.retry} disabled=${!v.saveBad}>${icon('saved',20)}<span>${v.saveText}</span></button>
    <button class="icon-btn undo" aria-label="Undo" title="Undo (Ctrl+Z)" disabled=${!v.canUndo} onClick=${v.undo}>${icon('undo',19)}</button>
    <button class="btn primary new-btn" aria-label="New trip" onClick=${v.newTrip}>${icon('plus',18)}<span>New trip</span></button>
  </div>
</header>`;

const eye = (hidden, name, toggle, place = 'on the map') => html`<button class="hide-stop" title=${(hidden ? 'Show ' : 'Hide ') + place} aria-label=${(hidden ? 'Show ' : 'Hide ') + name + ' ' + place} onClick=${toggle}>${icon(hidden ? 'eye-off' : 'eye',18)}</button>`;

const sidebar = v => html`<aside class="side" aria-label="Trip itinerary">
  <div class="cover">
    <img alt="" src=${v.stops.some(s=>s.name === 'Porto') ? './photos/cover.jpg' : photo(v.stops[0].name) || './photos/travel.jpg'}/>
    <div class="cover-text">
      <h1><button title="Edit trip" onClick=${v.show('edit')}><span>${v.title || 'Untitled trip'}</span>${icon('edit',17)}</button></h1>
      <button class="dates" title="Edit trip dates" onClick=${v.show('edit')}>
        ${icon('calendar',16)}${v.span}<i></i>${icon('moon',16)}${v.nightsText}
      </button>
    </div>
  </div>
  <div class="route-list" key=${v.tripId}>
    <div class="itinerary-head"><h2>Itinerary</h2><span>${plural(v.stops.length,'stop')}</span></div>
    ${v.parts.map(p=>html`<section class=${p.named ? 'part' : ''} key=${p.n} aria-label=${p.named ? p.label : undefined}>
    ${p.named && html`<div class=${'part-row' + (p.hidden ? ' off' : '')}><button class="part-head" title="Edit part" onClick=${p.edit}><h3>${p.label}</h3>${icon('edit',14)}<span>${p.range}</span></button>${eye(p.hidden, 'all of ' + p.label, p.toggleHidden)}</div>`}
    <ol class="stops">${p.stops.map(s=>html`${s.trips.map(t=>html`<li key=${'to ' + t.id} class=${'trip' + (t.hidden ? ' off' : '')}>
      <button class="via" title=${'Edit travel: ' + t.title} onClick=${()=>s.pick('travel')}>${icon(t.type,15)}<span>${legLabel(t.text)}</span></button>
      ${eye(t.hidden, t.title, t.toggleHidden, t.onMap ? undefined : 'in the list')}
    </li>`)}<li key=${s.name} class=${'stop-row' + (s.hidden ? ' off' : '')}>
      <button class="stop" aria-current=${s.sel ? 'step':undefined} onClick=${v.mode === 'map' || v.mode === 'stops' ? s.openMap : ()=>s.pick(v.mode === 'todo' && !s.sel ? '' : 'stop')} title=${'Open ' + s.name + (v.mode === 'map' || v.mode === 'stops' ? ' local map' : '')}>
        ${stopNumber(s)}
        ${photo(s.name) ? html`<img class="thumb" src=${photo(s.name)} alt=""/>` : html`<span class="thumb no-photo" style=${{color:s.bg}}>${icon('pin',26)}</span>`}
        <span class="stop-desc"><strong>${s.name}</strong><span>${s.range} <b>·</b> ${s.nightsText}</span></span>
      </button>
      ${v.mode === 'map' || v.mode === 'stops' ? html`<button class="icon-btn stop-action" title="Edit stop" aria-label=${'Edit '+s.name} onClick=${()=>s.pick('stop')}>${icon('edit',17)}</button>`
        : html`<button class="icon-btn stop-action" title="Open local map" aria-label=${'Open '+s.name+' local map'} onClick=${s.openMap}>${icon('map',17)}</button>`}
      ${eye(s.hidden, s.name, s.toggleHidden)}
    </li>`)}</ol></section>`)}
    <button class="add-stop" onClick=${v.show('add')}>${icon('plus',18)} Add destination</button>
  </div>
  <div class="quick">
    <button onClick=${v.goBudget}>${icon('budget',19)}<span><strong>${v.totalText}</strong> planned</span></button>
    <button onClick=${v.goBookings}>${icon('bookings',19)}<span>${v.todo ? html`<strong>${v.todo}</strong> to book` : 'All booked'}</span></button>
  </div>
</aside>`;

// showModal provides focus trapping, inert background and Escape in the browser.
class Panel extends window.htmPreact.Component {
  componentDidMount() { this.base.showModal(); this.base.querySelector('#add, #title, #part-name')?.focus(); }
  componentWillUnmount() { this.base.close(); }
  render({v}) {
    const s = v.cur;
    const titles = { edit:'Trip details', trips:'My trips', add:v.addingTo ? 'Add to ' + s.part.label : 'Add destination', part:'Part of the trip', travel:s.isFirst ? 'Travel to ' + s.name : v.stops[s.n-2].name + ' to ' + s.name, stop:s.name, remove:'Remove destination?' };
    const close = v.deleting ? () => {} : v.close;
    return html`<dialog class="panel" aria-labelledby="panel-title" onCancel=${e=>{ e.preventDefault(); close(); }}
      onClick=${e=>{ if(e.target === e.currentTarget) close(); }}>
      <div class="panel-inner">
        <div class="panel-head"><h2 id="panel-title">${titles[v.panel]}</h2><button class="icon-btn" aria-label="Close" disabled=${v.deleting} onClick=${close}>${icon('close',22)}</button></div>
        ${v.panel === 'edit' && html`
          <label>Trip name<input id="title" maxlength="80" placeholder="Untitled trip" value=${v.title} onInput=${v.setTitle}/></label>
          <div class="pair"><label>Start date<input type="date" value=${v.start} onChange=${v.setStart}/></label>
          <label>Budget (€)<input type="number" min="0" placeholder="No limit" value=${v.budget || ''} onInput=${v.setBudget}/></label></div>
          <button class="btn" onClick=${()=>window.print()}>${icon('print')} Print itinerary</button>
          ${v.asking ? html`<div class="confirm"><p>Delete “${v.title || 'Untitled trip'}” and all its stops? This can’t be undone.</p>
            ${v.deleteError && html`<p role="alert">Couldn’t delete this trip. Check the server and try again.</p>`}
            <div class="buttons"><button class="btn" disabled=${v.deleting} onClick=${v.keep}>Keep trip</button><button class="btn danger" disabled=${v.deleting} onClick=${v.deleteTrip}>Delete trip</button></div>
          </div>` : html`<div class="buttons"><button class="text-btn danger-text" onClick=${v.ask}>${icon('trash',16)} Delete this trip</button><button class="btn dark" onClick=${v.close}>Done</button></div>`}
        `}
        ${v.panel === 'trips' && html`<div class="trip-list">${v.trips.map(t=>html`<button aria-current=${t.id === v.tripId} onClick=${()=>v.pickTrip(t.id)}>
            ${icon('trips',21)}<span>${t.title || 'Untitled trip'}<small>${new Date(t.start+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric', month:'long',year:'numeric',timeZone:'UTC'})}</small></span>${icon(t.id === v.tripId ? 'check':'chevron')}
          </button>`)}</div>
          <button class="btn primary" onClick=${v.newTrip}>${icon('plus')} New trip</button>`}
        ${v.panel === 'add' && html`<div class="ask"><label for="add">Search for a place or paste a Google Maps link</label>
          <${PlaceSearch} id="add" label="Add a destination" hint="City, town or link" taken=${v.taken} onPick=${v.addStop}/></div>`}
        ${v.panel === 'part' && partEditor(v,s.part)}
        ${v.panel === 'travel' && travelEditor(v,s)}
        ${v.panel === 'stop' && stopEditor(v,s)}
        ${v.panel === 'remove' && html`<p>Remove ${s.name} and its plans from this trip?</p>
          <div class="buttons"><button class="btn" onClick=${v.show('stop')}>Cancel</button><button class="btn danger" onClick=${s.remove}>Remove destination</button></div>`}
      </div>
    </dialog>`;
  }
}

const partEditor = (v,p) => html`
  <label>Part name<input id="part-name" maxlength="60" placeholder="Untitled part" value=${p.name} onInput=${p.setName}/></label>
  <div class="stop-meta part-meta">${plural(p.stops.length,'stop')} · ${p.range} · ${p.nightsText}</div>
  <div class="buttons">
    <div class="stepper">
      <button class="icon-btn" disabled=${p.isFirst} onClick=${p.up} aria-label="Move part earlier" title="Move part earlier">${icon('up')}</button>
      <span>${p.n} of ${p.count}</span>
      <button class="icon-btn" disabled=${p.isLast} onClick=${p.down} aria-label="Move part later" title="Move part later">${icon('down')}</button>
    </div>
    <button class="btn" onClick=${p.add}>${icon('plus',16)} Add a stop here</button>
  </div>
  <div class="buttons"><button class="text-btn danger-text" title="Its stops stay on the trip" onClick=${p.remove}>${icon('trash',16)} Remove part, keep stops</button><button class="btn dark" onClick=${v.close}>Done</button></div>`;

const bookedButton = (label, on, toggle) => html`<button class=${'btn'+(on ? ' dark':'')} aria-pressed=${on} onClick=${toggle}>${on && icon('check',15)} ${label}</button>`;
const travelEditor = (v,s) => html`
  <div class="pair costs">
    <label>Getting here<input value=${s.way} placeholder=${s.guess} onInput=${s.setWay}/></label>
    <label>Fare (€)<input type="number" min="0" inputmode="decimal" placeholder="0" value=${s.fare || ''} onInput=${s.setFare}/></label>
  </div>
  ${s.landings.length > 0 && html`<label>Flight lands in<select value=${s.land} onChange=${s.setLand}>
    <option value="">${s.name}</option>${s.landings.map(n=>html`<option value=${n}>${n}, then drive</option>`)}
  </select></label>`}
  <div class="travel-status">
    ${!s.byCar && bookedButton({plane:'Flight', train:'Train', bus:'Bus', ferry:'Ferry'}[s.trips[0].type] + ' booked', s.tOk, s.toggleTravel)}
    ${s.trips.some(t=>t.type === 'car') && html`${bookedButton('Rental car booked', v.car.done, v.car.toggle)}<small>The car status applies to every drive on this trip.</small>`}
  </div>
  <div class="buttons"><span></span><button class="btn dark" onClick=${v.close}>Done</button></div>`;

const stopEditor = (v,s) => html`
  <div class="stop-meta">${stopNumber(s)} ${s.country} · ${s.range}${s.part.named && ' · ' + s.part.label}</div>
  ${!v.local && html`<button class="btn local-entry" onClick=${s.openMap}>${icon('map',17)} Open ${s.name} map ${icon('arrow',16)}</button>`}
  <div class="buttons">
    <div class="stepper">
      <button class="icon-btn" disabled=${s.minNights} onClick=${s.less} aria-label="One night less">${icon('minus')}</button>
      <strong>${s.nightsText}</strong>
      <button class="icon-btn" onClick=${s.more} aria-label="One night more">${icon('plus')}</button>
    </div>
    <div class="stepper">
      <button class="icon-btn" disabled=${s.isFirst} onClick=${s.up} aria-label="Move earlier" title="Move earlier">${icon('up')}</button>
      <span>${s.n} of ${v.stops.length}</span>
      <button class="icon-btn" disabled=${s.isLast} onClick=${s.down} aria-label="Move later" title="Move later">${icon('down')}</button>
    </div>
  </div>
  ${!s.startsPart && html`<button class="btn" onClick=${s.startPart}>${icon('stops',16)} Start a new part here</button>`}
  <div class="pair costs">
    <label>Stay<input value=${s.stay} placeholder="Not chosen yet" onInput=${s.setStay}/></label>
    <label>€/night<input type="number" min="0" inputmode="decimal" placeholder="0" value=${s.rate || ''} onInput=${s.setRate}/></label>
  </div>
  <div class="plans">
    <div class="buttons"><h3>Plans</h3><button class="text-btn" onClick=${v.go('todo')}>Things to do ${icon('arrow',16)}</button></div>
    ${s.plans.map(p=>html`<div key=${p.name}>
      <button class="plan-row" aria-expanded=${v.plan?.k === p.k} onClick=${v.editPlan(p.k)}><span>${p.dayText}</span>${p.name}${icon(v.plan?.k === p.k ? 'up':'down',16)}</button>
      ${v.plan?.k === p.k && html`<div class="pair costs plan-form">
        <label>Day<select value=${v.plan.day} onChange=${v.plan.setDay}>${s.dayOptions.map(d=>html`<option value=${d.v}>${d.t}</option>`)}</select></label>
        <label>Cost (€)<input type="number" min="0" placeholder="0" value=${v.plan.cost || ''} onInput=${v.plan.setCost}/></label>
        <button class=${'btn'+(v.plan.ticket ? ' dark':'')} onClick=${v.plan.flipTicket} aria-pressed=${v.plan.ticket}>${v.plan.ticket && icon('check',15)} Needs a ticket</button>
        <button class="text-btn danger-text" onClick=${v.plan.remove}>Remove</button>
      </div>`}
    </div>`)}
    <form class="add-plan" onSubmit=${v.addPlan}>
      <input aria-label="New plan" placeholder="Add a plan" value=${v.planName} onInput=${v.setPlanName}/>
      <select aria-label="Day of the plan" value=${v.planDay} onChange=${v.setPlanDay}>${s.dayOptions.map(d=>html`<option value=${d.v}>${d.t}</option>`)}</select>
      <button class="btn" type="submit" disabled=${!v.planName.trim() || s.plans.some(p=>p.name===v.planName.trim())}>Add</button>
    </form>
  </div>
  <div class="buttons">
    <button class="text-btn danger-text" disabled=${v.onlyOne} onClick=${v.show('remove')}>${icon('trash',16)} Remove stop</button><button class="btn dark" onClick=${v.close}>Done</button>
  </div>`;

const newTripView = app => {
  const {id,form:f} = app.state;
  const set = (k,t) => app.setState(o=>({form:{...o.form,[k]:t}}));
  const field = k => e=>set(k,e.target.value);
  return html`<div class="blank"><form class="new" onSubmit=${e=>app.createTrip(e)}>
    ${brand()}<h1>${id ? 'New trip' : 'Plan your first trip'}</h1>
    <label>Trip name<input id="new-title" required maxlength="80" placeholder="Portugal in spring" value=${f.title} onInput=${field('title')}/></label>
    ${f.place ? html`<div class="buttons"><div class="chosen">First stop<strong>${f.place.name}, ${f.place.country}</strong></div><button type="button" class="btn" onClick=${()=>set('place',null)}>Change</button></div>`
      : html`<div class="ask"><label for="new-city">First stop</label><${PlaceSearch} id="new-city" label="First stop" hint="Any town in the world" taken=${[]} onPick=${p=>set('place',p)} /></div>`}
    <div class="pair"><label>Start date<input id="new-start" type="date" required value=${f.start} onChange=${field('start')}/></label>
    <label>Budget (€)<input id="new-budget" type="number" min="0" placeholder="Optional" value=${f.budget} onInput=${field('budget')}/></label></div>
    <div class="buttons">${id && html`<button type="button" class="btn" onClick=${()=>app.setState({making:false})}>Cancel</button>`}
      <button type="submit" class="btn primary" disabled=${!f.place || !f.title.trim()}>Create trip ${icon('arrow')}</button>
    </div>
  </form></div>`;
};

// A compact paper copy is available from the trip editor or the browser's Print command.
const printTrip = v => html`<section class="print-trip">
  <header>${brand()}<span>${v.span} · ${v.nightsText}</span></header>
  <h1>${v.title || 'Untitled trip'}</h1>
  <p>${plural(v.stops.length,'stop')} · ${v.doneText} · ${v.totalText} planned${v.budget ? ' of '+eur(v.budget) : ''}</p>
  ${v.parts.map(part=>html`${part.named && html`<h2 class="print-part">${part.label} <small>${part.range} · ${part.nightsText}</small></h2>`}${part.stops.map(s=>html`<article>
    <h2>${s.n}. ${s.name} <small>${s.range} · ${s.nightsText}</small></h2>
    ${s.trips.map((t,i)=>html`<div><b>${i ? 'Drive' : 'Travel'}</b><span>${legLabel(t.text)}</span><em>${t.booked ? 'Booked' : 'To book'}</em><span>${i ? '' : s.cTravel}</span></div>`)}
    <div><b>Stay</b><span>${s.stayItems[0].text}</span><em>${s.stayItems[0].status}</em><span>${s.cStay}</span></div>
    ${s.plans.map(p=>html`<div><b>${v.days[p.abs]?.full}</b><span>${p.name}${PART[p.s] && ' · '+ PART[p.s]}</span>
      <em>${p.ok === undefined ? '' : p.ok ? 'Booked' : 'To book'}</em><span>${p.cost ? eur(p.cost) : ''}</span></div>`)}
  </article>`)}`)}
  <footer>Includes ${eur(v.daily)} per night for daily spending. Check sample prices and travel times before booking.</footer>
</section>`;

const view = v => html`<div class="tp" data-view=${v.mode}>
  ${header(v)}
  ${printTrip(v)}
  ${v.local ? html`<${LocalMap} v=${v}/>` : html`${sidebar(v)}
  <main class="main">
    ${v.mode === 'map' ? html`<${RouteMap} key=${v.tripId} v=${v}/>` : v.mode !== 'stops' && plannerView(v)}
  </main>`}
  ${v.panel && html`<${Panel} key=${v.panel} v=${v}/>`}
</div>`;
