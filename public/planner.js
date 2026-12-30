// Secondary views share the same trip calculations and actions as the route.
const plannerHeading = (title, subtitle, controls) => html`
  <header class="pl-heading">
    <div><h2 id="planner-title">${title}</h2>${subtitle && html`<p>${subtitle}</p>`}</div>
    ${controls}
  </header>`;

const plannerStop = (s, detail) => {
  const src = photo(s.name);
  return html`<button type="button" class="pl-stop" onClick=${() => s.pick('stop')} aria-label=${'Edit ' + s.name + ', ' + detail}>
    ${src ? html`<img src=${src} loading="lazy" alt="" />` : html`<span class="pl-index" style=${{ background: s.bg, color: s.fg }}>${s.n}</span>`}
    <span><strong>${s.name}</strong><small>${detail}</small></span>${icon('edit', 14)}
  </button>`;
};

const plannerSwitch = (label, options, value, change) => html`
  <div class="pl-switch" role="group" aria-label=${label}>
    ${options.map(([id, name]) => html`<button key=${id} type="button" aria-pressed=${id === value} onClick=${() => change(id)}>${name}</button>`)}
  </div>`;

// A weekly grid for wider views and a chronological list at phone widths.
const plannerEvents = (day) => day.items.map(i => html`
  <span class="pl-event" data-travel=${!!i.travel} data-pending=${!!i.pending}>
    <i aria-hidden="true"></i><span>${i.text}${i.pending && html`<span class="pl-sr">, still to book</span>`}</span>
  </span>`);

class PlannerCalendar extends window.htmPreact.Component {
  state = { layout: 'week' };
  render({ v }, { layout }) {
    const controls = plannerSwitch('Calendar layout', [['week', 'Calendar'], ['agenda', 'Agenda']], layout, layout => this.setState({ layout }));
    return html`<div class="pl-calendar" data-layout=${layout}>
      ${plannerHeading(v.calTitle, v.span + ' · ' + v.nightsText, controls)}
      <div class="pl-weeks">
        <div class="pl-weekdays">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => html`<span>${w}</span>`)}</div>
        ${v.weeks.map(w => html`<div class="pl-week">
          ${w.days.map(d => html`<div class="pl-day" data-in-trip=${String(d.inTrip)} aria-label=${d.full}>
            <strong>${d.label}</strong>${plannerEvents(d)}
          </div>`)}
          ${w.bars.map(b => html`<button type="button" class="pl-bar" key=${b.name}
            style=${{ left: b.left, width: b.width, '--tint': b.bg, '--corners': b.radius }}
            title=${b.name} onClick=${() => b.pick('stop')}>${b.name}</button>`)}
        </div>`)}
      </div>
      <div class="pl-agenda">
        ${v.weeks.flatMap(w => w.days).filter(d => d.inTrip).map(d => html`
          <div class="pl-agenda-day">
            <button type="button" onClick=${() => d.city.pick('stop')} style=${{ '--tint': d.city.bg }}>
              <strong>${d.full}</strong><span>${d.city.name}</span>
            </button>
            <div>${d.items.length ? plannerEvents(d) : html`<span class="pl-muted">No plans yet</span>`}</div>
          </div>`)}
      </div>
      <div class="pl-key">
        <span class="pl-event" data-travel="true"><i></i>Travel</span>
        <span class="pl-event"><i></i>Plan</span>
        <span class="pl-event" data-pending="true"><i></i>Still to book</span>
      </div>
    </div>`;
  }
}

const plannerDraft = (v, d) => html`<form class="pl-draft" onSubmit=${v.saveDraft}>
  <p role="status">${d.note}</p>
  <div class="pl-draft-inputs">
    <label>Idea<input autofocus required value=${d.name} onInput=${d.setName} /></label>
    <label>Destination<select required value=${d.city} onChange=${d.setCity}>
      <option value="">Choose a place</option>
      ${d.cities.map(c => html`<option value=${c.name}>${c.label}</option>`)}
    </select></label>
    <label>Closed on<select value=${d.shut} onChange=${d.setShut}>
      <option value="">No fixed day</option>
      ${['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'].map((day, i) =>
        html`<option value=${String((i + 1) % 7)}>${day}</option>`)}
    </select></label>
  </div>
  <div class="pl-row">
    <div class="pl-buttons" role="group" aria-label="When it works">
      ${d.toggles.map(t => html`<button type="button" class="btn" aria-pressed=${t.on} onClick=${t.flip}>${t.label}</button>`)}
    </div>
    <div class="pl-buttons">
      <button type="button" class="btn subtle" onClick=${v.dropDraft}>Discard</button>
      <button type="submit" class="btn primary" disabled=${d.bad}>Save idea</button>
    </div>
  </div>
</form>`;

const plannerIdeas = v => html`
  ${plannerHeading('Ideas', v.ideasHead)}
  ${v.hasDraft ? plannerDraft(v, v.draft) : html`
    <form class="pl-add" onSubmit=${v.readLink}>
      <input aria-label="Link or idea" required placeholder=${v.ideaHint} value=${v.linkText} onInput=${v.setLinkText} />
      <button type="submit" class="btn primary">${icon('plus', 17)} Add idea</button>
    </form>
    <div class="pl-help"><span role="status">${v.ideaNote}</span>
      ${v.tryLink && html`<button type="button" onClick=${v.tryLink}>Try a Google Maps link</button>`}
    </div>`}
  <div class="pl-destinations">
    ${v.ideaCols.map((k, index) => {
      const src = photo(k.name) || (v.onlyOne && './photos/travel.jpg');
      const schedule = () => { v.stops[index].pick(); v.go('todo')(); };
      return html`<article key=${k.name} class="pl-collection">
        <button type="button" class="pl-cover" onClick=${schedule} aria-label=${'Schedule ideas in ' + k.name}>
          ${src && html`<img loading="lazy" src=${src} alt="" />`}
          <strong>${k.name}</strong><span>${k.cards.length ? k.count + ' planned' : 'No ideas yet'}</span>
        </button>
        ${k.cards.map(i => html`<button class="pl-suggestion" type="button" onClick=${i.act}>
          <strong>${i.name}</strong>${i.note && html`<p>${i.note}</p>`}<small data-planned=${!!i.planned}>${i.planned && icon('check', 14)}${i.why}</small>
        </button>`)}
        ${!k.cards.length && html`<button type="button" class="pl-suggestion pl-first" onClick=${schedule}>${icon('plus', 16)} Add your first idea</button>`}
      </article>`;
    })}
  </div>
  ${v.hasOff && html`<div class="pl-beyond">
    <h3>Beyond your route</h3><p class="pl-muted">Extra distances are measured in a straight line.</p>
    ${v.offRoute.map(o => html`<div key=${o.name} class="pl-detour">
      <div><strong>${o.name}</strong><span>${o.extra}</span>${o.list.map(i => html`<p><b>${i.name}</b>${i.note && html`<br />${i.note}`}</p>`)}</div>
      <button class="btn" type="button" onClick=${o.add} aria-label=${o.where + ' – ' + o.name}>${icon('plus', 15)}${o.where}</button>
    </div>`)}
  </div>`}
`;

// When the two lists stack, bring the next choice into view.
const plannerPick = (action, next) => event => {
  const page = event.currentTarget.closest('.planner');
  action();
  if (next && page.clientWidth < 890) requestAnimationFrame(() => {
    const target = (next === '.pl-schedule' && page.querySelector('.pl-slot[data-kind=fit]')) || page.querySelector(next);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });
  });
};

const plannerDay = d => {
  const times = ['Morning', 'Afternoon', 'Evening'];
  let slot = 0;
  return html`<div class="pl-time-row">
    <div class="pl-time-day">
      <strong>${d.label}</strong>
      <button type="button" onClick=${d.toggleRain} aria-pressed=${d.rain} aria-label=${d.rainLabel}>${icon('rain', 15)} Rain</button>
    </div>
    ${d.cells.map(c => {
      const time = times.slice(slot, slot + c.span).join(' & ');
      slot += c.span;
      return html`<button type="button" class="pl-slot" data-kind=${c.kind}
        style=${{ gridColumn: 'span ' + c.span }} disabled=${c.off} aria-pressed=${c.selected}
        aria-label=${[d.label, time, c.title, c.sub].filter(Boolean).join(', ')}
        onClick=${c.act && plannerPick(c.act, c.kind === 'free' && !c.selected && '.pl-choices h3')}>
        <small class="pl-part">${time}</small>
        ${c.title && html`<strong>${c.kind === 'fit' && icon('plus', 16)}${c.title}</strong>`}
        ${c.sub && html`<small>${c.sub}</small>`}
      </button>`;
    })}
  </div>`;
};

const plannerTodo = v => {
  const controls = html`<div class="pl-buttons">
    ${!v.onlyOne && html`<select aria-label="Destination" value=${v.cur.name} onChange=${e => v.stops[e.target.selectedIndex].pick()}>
      ${v.stops.map(s => html`<option value=${s.name}>${s.name}</option>`)}
    </select>`}
    <button type="button" class="btn primary" onClick=${v.fillGaps} disabled=${v.noFill}>Fill the gaps</button>
  </div>`;
  return html`
    ${plannerHeading(v.todoTitle, v.cur.range + ' · ' + v.cur.nightsText, controls)}
    <div class="pl-row pl-hint">
      <p role="status">${v.todoHint}</p>
      ${v.holding && html`<div class="pl-buttons">
        ${v.heldLink && html`<a class="btn" href=${v.heldLink} target="_blank" rel="noopener noreferrer">Open link</a>`}
        ${v.ownIdea && html`<button type="button" class="btn" onClick=${v.dropIdea}>Delete idea</button>`}
        ${v.movingPlan && html`<button type="button" class="btn" onClick=${v.unplan}>Take off the plan</button>`}
        <button type="button" class="btn subtle" onClick=${v.cancelPick}>${icon('close', 14)} Cancel</button>
      </div>`}
    </div>
    <div class="pl-todo">
      <div class="pl-schedule" style=${{ '--tint': v.cur.bg }} tabindex="-1" aria-label="Daily schedule">
        <div class="pl-time-row pl-time-title"><span></span><span>Morning</span><span>Afternoon</span><span>Evening</span></div>
        ${v.dayRows.map(plannerDay)}
      </div>
      <div class="pl-choices">
        <h3 tabindex="-1" aria-live="polite">${v.ideasTitle}</h3>
        ${v.ideas.map(i => html`<button class="pl-choice" key=${i.name} type="button" aria-pressed=${i.on} disabled=${i.off}
          onClick=${plannerPick(i.act, !i.on && '.pl-schedule')}>
          <span><strong>${i.name}</strong>${i.price && html`<span>${i.price}</span>`}</span>
          ${i.note && html`<p>${i.note}</p>`}<small><b>${i.why}</b>${i.meta}</small>
        </button>`)}
        <form class="pl-add" onSubmit=${v.addIdea}>
          <input required aria-label="New idea" placeholder="Add your own idea" value=${v.ideaName} onInput=${v.setIdeaName} />
          <button type="submit" class="btn dark">Add</button>
        </form>
      </div>
    </div>
  `;
};

class PlannerBookings extends window.htmPreact.Component {
  state = { filter: 'all' };
  render({ v }, { filter }) {
    const tabs = [['all', 'All'], ['open', 'To book'], ['done', 'Booked']];
    const controls = plannerSwitch('Booking status', tabs, filter, filter => this.setState({ filter }));
    const visible = i => filter === 'all' || i.done === (filter === 'done');
    const groups = [['travelItems', 'Travel'], ['stayItems', 'Stay'], ['ticketItems', 'Tickets']];
    const rows = v.stops.filter(s => groups.some(([field]) => s[field].some(visible)));
    return html`
      ${plannerHeading('Bookings', html`<span role="status">${v.doneText} · ${v.openText}</span>`, controls)}
      <div class="pl-track" aria-hidden="true"><span style=${{ width: 100 * v.done / v.all + '%' }}></span></div>
      <p class="pl-muted">Select a booking to change its status.</p>
      <div class="pl-bookings">
        ${v.car && visible(v.car) && html`<article class="pl-book-row pl-car" key="rental car">
          <div class="pl-car-name">${icon('car', 20)}<span><strong>Rental car</strong><small>${v.car.drives}</small></span></div>
          <div class="pl-book-group"><button type="button" class="pl-book" onClick=${v.car.toggle} aria-pressed=${v.car.done} aria-label=${'Rental car, ' + v.car.status}>
            <span class="pl-tick">${v.car.done && icon('check', 13)}</span><span>One car for every drive<small>${v.car.status}</small></span>
          </button></div>
        </article>`}
        ${rows.map(s => html`<article class="pl-book-row" key=${s.name}>
          ${plannerStop(s, s.range)}
          ${groups.map(([field, label]) => {
            const items = s[field].filter(visible);
            const pictogram = { travelItems: transport(s.leg), stayItems: 'bed', ticketItems: 'ticket' }[field];
            return html`<div class="pl-book-group">
              <h3>${icon(pictogram, 16)} ${label}</h3>
              ${items.length ? items.map(i => html`
                <button type="button" class="pl-book" key=${i.text} onClick=${i.toggle} aria-pressed=${i.done}
                  aria-label=${[s.name, label, i.text, i.status].join(', ')}>
                  <span class="pl-tick">${i.done && icon('check', 13)}</span>
                  <span>${i.text}<small>${i.status}</small></span>
                </button>`) : html`<span class="pl-empty">${field === 'travelItems' && s.byCar ? 'By rental car' : filter === 'all' ? 'No tickets' : '—'}</span>`}
            </div>`;
          })}
        </article>`)}
        ${!rows.length && !(v.car && visible(v.car)) && html`<p class="pl-empty-list" role="status">${filter === 'open' ? 'Everything is booked.' : 'No confirmed bookings yet.'}</p>`}
      </div>`;
  }
}

const plannerBudget = v => {
  const controls = html`<div class="pl-money">
    <label>Daily spend (€)<input type="number" min="0" inputmode="decimal" step="5" value=${v.daily || ''} placeholder="0" onInput=${v.setDaily} /></label>
    <label>Budget (€)<input type="number" min="0" inputmode="decimal" step="50" value=${v.budget || ''} placeholder="0" onInput=${v.setBudget} /></label>
  </div>`;
  const split = parts => html`<div class="pl-track" aria-hidden="true">${parts.map(c => html`<span style=${{ background: c.color, width: c.pct }}></span>`)}</div>`;
  return html`<div class="pl-budget">
    ${plannerHeading('Trip budget', v.span + ' · ' + v.nightsText, controls)}
    <div class="pl-totals">
      <div class="pl-row">
        <div><small>Estimated cost</small><strong>${v.totalText}</strong></div>
        <span role="status" data-over=${!!v.budget && v.total > v.budget}>${v.leftText}</span>
      </div>
      ${split(v.cats)}
      <div class="pl-categories">${v.cats.map(c => html`<div>
        <span><i style=${{ background: c.color }}></i>${c.name}</span><strong>${c.sum}</strong>
      </div>`)}</div>
    </div>
    <h3>Costs by destination</h3>
    <div class="pl-costs">
      <div class="pl-cost-row pl-cost-head" aria-hidden="true">
        <span>Destination</span><span></span>${v.cats.map(c => html`<span>${c.name}</span>`)}<span>Total</span>
      </div>
      ${v.stops.map(s => html`<div class="pl-cost-row" key=${s.name}>
        ${plannerStop(s, s.nightsText)} ${split(s.split)}
        ${[s.cStay, s.cTravel, s.cTickets, s.cDaily].map((cost, i) => html`<span><small>${v.cats[i].name}</small>${cost}</span>`)}
        <strong><small class="pl-sr">Total</small>${s.cTotal}</strong>
      </div>`)}
    </div>
    <p class="pl-muted">Built-in prices are estimates. Select a destination to update its costs.</p>
  </div>`;
};

const plannerView = v => {
  let content;
  switch (v.mode) {
    case 'calendar': content = html`<${PlannerCalendar} v=${v} />`; break;
    case 'ideas': content = plannerIdeas(v); break;
    case 'todo': content = plannerTodo(v); break;
    case 'bookings': content = html`<${PlannerBookings} v=${v} />`; break;
    case 'budget': content = plannerBudget(v); break;
    default: return null;
  }
  return html`<section class="planner" aria-labelledby="planner-title" key=${v.tripId + '-' + v.mode}>
    <div class="pl-content">${content}</div>
  </section>`;
};

