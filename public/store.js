// Saved trips, kept by server.js in data/trips.json.
const Store = {
  async call(method, id, body, headers) {
    const payload = body && JSON.stringify(body);
    const r = await fetch('/api/trips' + (id ? '/' + id : ''), {
      method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...headers }, body: payload,
      // Let ordinary saves finish when the tab closes, within the browser's keepalive quota.
      keepalive: !!payload && new TextEncoder().encode(payload).length < 60000,
    });
    if (r.status === 409) return null;   // someone else saved first
    if (!r.ok) throw new Error('The trips could not be ' + (method === 'GET' ? 'read' : 'saved'));
    const data = await r.json();
    return id ? data : { trips: data, versions: JSON.parse(r.headers.get('X-Versions') || '{}') };
  },
  seen: new Map(),   // id -> the version and trip this page's changes build on
  // Reads the trips now, when you come back to the page, and every few seconds while `idle()`,
  // because someone else or another tab may change them.
  onSnapshot(next, failed, idle = () => false) {
    const read = () => {
      const before = this.changes;
      return this.call('GET').then(({ trips, versions }) => {
        if (before !== this.changes) return;
        const docs = Object.entries(trips);
        if (this.ready && docs.length === this.seen.size && docs.every(([id]) => versions[id] && versions[id] === this.seen.get(id)?.version)) return;
        this.ready = true;
        [...this.seen.keys()].forEach((id) => { if (!Object.hasOwn(trips, id)) this.seen.delete(id); });
        next({ docs: docs.map(([id, t]) => ({ id, data: () => t, accept: (trip) => this.seen.set(id, { version: versions[id], trip }) })) });
      }).catch(failed);
    };
    read();
    addEventListener('focus', read);
    const again = () => setTimeout(async () => { if (idle()) await read(); again(); }, 4000);
    again();
  },
  changes: 0,   // a read that started before a save is out of date
  doc(id) {
    const change = async (write) => { this.changes++; try { return await write(); } finally { this.changes++; } };
    return {
      // Resolves to the joined trip if someone else had changed it too.
      set: (trip) => change(async () => {
        const seen = this.seen.get(id);
        const r = await this.call('PUT', id, trip, seen && { 'If-Match': seen.version }) || await this.call('PUT', id, { base: seen.trip, trip });
        // Until the page shows the joined trip, its changes still build on what it sent.
        this.seen.set(id, { version: r.trip ? 'joined' : r.version, trip });
        return r.trip && { data: () => r.trip, accept: (trip) => this.seen.set(id, { version: r.version, trip }) };
      }),
      delete: () => change(async () => { await this.call('DELETE', id); this.seen.delete(id); }),
    };
  },
};

