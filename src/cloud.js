/* ESC Filler cloud: optional sign-in, company team, and offline-first sync.
   Off unless CLOUD_CONFIG has a Supabase URL and public (anon) key.
   Data model: every piece of app data is a "record" {kind, id, data} owned by a company.
   The phone keeps working offline; changes are pushed and pulled whenever there is signal. */
const CLOUD_CONFIG = { url: '', anonKey: '' }; /*CLOUD_CONFIG*/

const Cloud = (() => {
  let api = null;          // backend adapter (Supabase, or a fake in tests)
  let user = null;         // {userId, email}
  let company = null;      // {id, name, role, profile}
  let meta = null;         // sync bookkeeping, saved on the phone
  let syncing = false, syncTimer = null, markTimer = null, lastError = '';
  const listeners = new Set();
  const DELETED = '__deleted__';

  /* ---------- canonical JSON so the same data always hashes the same ---------- */
  const canon = v => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  };
  const hash = v => { const s = canon(v); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + s.length; };

  /* ---------- Supabase adapter ---------- */
  function supabaseApi(cfg) {
    const sb = supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'esc-filler-auth' } });
    const chk = r => { if (r.error) throw new Error(r.error.message || String(r.error)); return r.data; };
    const who = s => s && s.user ? { userId: s.user.id, email: s.user.email } : null;
    return {
      async session() { const r = await sb.auth.getSession(); return who(r.data && r.data.session); },
      onAuth(fn) { sb.auth.onAuthStateChange((_e, s) => fn(who(s))); },
      async sendCode(email) { chk(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })); },
      async verifyCode(email, token) { const d = chk(await sb.auth.verifyOtp({ email, token, type: 'email' })); return who(d.session) || { userId: d.user.id, email: d.user.email }; },
      async signInPassword(email, password) { const d = chk(await sb.auth.signInWithPassword({ email, password })); return who(d.session); },
      async signOut() { await sb.auth.signOut(); },
      async myCompanies(uid) {
        const rows = chk(await sb.from('members').select('role, company_id, companies(id, name, profile, plan)').eq('user_id', uid));
        return rows.map(m => ({ id: m.company_id, role: m.role, name: m.companies ? m.companies.name : '', profile: (m.companies && m.companies.profile) || {} }));
      },
      async myInvites(email) { return chk(await sb.from('invites').select('id, company_id, company_name, role, email, expires_at').eq('email', String(email).toLowerCase()).is('accepted_at', null)); },
      async createCompany(name, myName) { return chk(await sb.rpc('create_company', { company_name: name, my_name: myName })); },
      async acceptInvite(id, myName) { return chk(await sb.rpc('accept_invite', { invite_id: id, my_name: myName })); },
      async pull(cid, since, limit) { return chk(await sb.from('records').select('kind, id, data, deleted, updated_at, updated_by, seq').eq('company_id', cid).gt('seq', since).order('seq', { ascending: true }).limit(limit)); },
      async push(cid, rows) { chk(await sb.from('records').upsert(rows.map(r => ({ company_id: cid, ...r })), { onConflict: 'company_id,kind,id' })); },
      async saveCompany(cid, name, profile) { chk(await sb.from('companies').update({ name, profile }).eq('id', cid)); },
      async members(cid) { return chk(await sb.from('members').select('user_id, role, name, email, created_at').eq('company_id', cid).order('created_at', { ascending: true })); },
      async invites(cid) { return chk(await sb.from('invites').select('id, email, role, created_at, expires_at').eq('company_id', cid).is('accepted_at', null).order('created_at', { ascending: true })); },
      async invite(cid, companyName, email, role) { chk(await sb.from('invites').insert({ company_id: cid, company_name: companyName, email, role })); },
      async cancelInvite(id) { chk(await sb.from('invites').delete().eq('id', id)); },
      async setRole(cid, uid, role) { chk(await sb.from('members').update({ role }).eq('company_id', cid).eq('user_id', uid)); },
      async setMyName(cid, uid, name) { chk(await sb.from('members').update({ name }).eq('company_id', cid).eq('user_id', uid)); },
      async removeMember(cid, uid) { chk(await sb.from('members').delete().eq('company_id', cid).eq('user_id', uid)); },
      async transferOwner(cid, uid) { chk(await sb.rpc('transfer_ownership', { cid, new_owner: uid })); },
      async uploadPhoto(cid, id, bytes) {
        const r = await sb.storage.from('photos').upload(`${cid}/${id}.jpg`, new Blob([bytes], { type: 'image/jpeg' }), { contentType: 'image/jpeg', upsert: false });
        if (r.error && !/exist|duplicate|409/i.test(r.error.message + ' ' + (r.error.statusCode || ''))) throw new Error(r.error.message);
      },
      async downloadPhoto(cid, id) { const r = await sb.storage.from('photos').download(`${cid}/${id}.jpg`); if (r.error || !r.data) return null; return new Uint8Array(await r.data.arrayBuffer()); },
      async deleteCompanyPhotos(cid) {
        for (let guard = 0; guard < 200; guard++) {
          const list = chk(await sb.storage.from('photos').list(cid, { limit: 1000 }));
          if (!list.length) return;
          chk(await sb.storage.from('photos').remove(list.map(f => `${cid}/${f.name}`)));
        }
      },
      async deleteAccount() { chk(await sb.rpc('delete_my_account')); }
    };
  }

  /* ---------- local records: app state <-> cloud records ---------- */
  const key = (kind, id) => kind + '/' + id;
  function localRecords() {
    const out = {};
    const put = (kind, id, data) => { out[key(kind, id)] = { kind, id: String(id), data }; };
    for (const s of settings.sites) put('site', s.id, s);
    for (const e of log) put('log', e.id, e);
    for (const sid in history) put('history', sid, { dates: history[sid] });
    for (const w of waterLog) { if (!w.id) w.id = uid(); put('water', w.id, w); }
    for (const sid in lastControls) put('lastControls', sid, { list: lastControls[sid] });
    if (trip && user) put('trip', 'current:' + user.userId, trip);
    return out;
  }
  function applyRemote(r) {
    const d = r.deleted ? null : r.data;
    const upsertBy = (arr, item) => { const i = arr.findIndex(x => x.id === r.id); if (d) { if (i >= 0) arr[i] = item; else arr.push(item); } else if (i >= 0) arr.splice(i, 1); };
    switch (r.kind) {
      case 'site': upsertBy(settings.sites, d && { ...d, id: r.id }); break;
      case 'log': upsertBy(log, d && { ...d, id: r.id }); break;
      case 'water': upsertBy(waterLog, d && { ...d, id: r.id }); break;
      case 'history': if (d) history[r.id] = d.dates || []; else delete history[r.id]; break;
      case 'lastControls': if (d) lastControls[r.id] = d.list || []; else delete lastControls[r.id]; break;
      case 'trip': if (user && r.id === 'current:' + user.userId) trip = d; break;
    }
  }

  /* ---------- bookkeeping ---------- */
  const freshMeta = () => ({ companyId: company ? company.id : null, cursor: 0, known: {}, changedAt: {}, uploaded: {}, lastSync: 0, profileHash: '' });
  async function loadMeta() { meta = (await safe(DB.get('cloudMeta'))) || freshMeta(); }
  const saveMeta = () => safe(DB.set('cloudMeta', meta));

  // Compare app state with what the cloud last had; stamp new local changes with the time we noticed them.
  function markChanges() {
    if (!meta || !company) return;
    const cur = localRecords(), now = Date.now();
    for (const k in cur) {
      const h = hash(cur[k].data);
      if (meta.known[k] === h) delete meta.changedAt[k];
      else if (!meta.changedAt[k]) meta.changedAt[k] = now;
    }
    for (const k in meta.known) if (!cur[k] && meta.known[k] !== DELETED && !meta.changedAt[k]) meta.changedAt[k] = now;
    if (company && meta.profileHash && hash(companyProfileLocal()) !== meta.profileHash && !meta.profileChangedAt) meta.profileChangedAt = now;
  }
  const companyProfileLocal = () => ({ address: settings.company.address || '', phone: settings.company.phone || '', logo: settings.company.logo || null, reportColor: settings.company.reportColor || '' });

  // Called by the app after every local save.
  function changed() {
    if (!company) return;
    clearTimeout(markTimer); markTimer = setTimeout(() => { markChanges(); saveMeta(); notify(); }, 400);
    clearTimeout(syncTimer); syncTimer = setTimeout(() => sync(), 15000);
  }

  /* ---------- sync ---------- */
  async function sync({ quiet = true } = {}) {
    if (!api || !user || !company || syncing) return false;
    if (!navigator.onLine) { lastError = 'Offline. Changes will upload when you have signal.'; notify(); return false; }
    syncing = true; notify();
    try {
      markChanges();
      // 1. pull everything newer than our cursor
      let applied = false, profileDirty = false;
      const before = localRecords(), curHash = {};
      for (const k in before) curHash[k] = hash(before[k].data);
      for (let page = 0; page < 1000; page++) {
        const rows = await api.pull(company.id, meta.cursor || 0, 500);
        for (const r of rows) {
          const k = key(r.kind, r.id), remoteAt = Date.parse(r.updated_at) || 0, local = meta.changedAt[k];
          const remoteHash = r.deleted ? DELETED : hash(r.data);
          if (local && local > remoteAt) {
            // our unsent edit is newer: keep ours, it goes up in step 2
          } else {
            if (remoteHash !== (curHash[k] || DELETED)) { applyRemote(r); applied = true; curHash[k] = remoteHash; }
            delete meta.changedAt[k];
          }
          meta.known[k] = remoteHash;
          meta.cursor = Math.max(meta.cursor || 0, Number(r.seq) || 0);
        }
        if (rows.length < 500) break;
      }
      // company profile (header details shared by the team)
      const fresh = (await api.myCompanies(user.userId)).find(c => c.id === company.id);
      if (!fresh) throw new Error('You are no longer a member of ' + company.name + '.');
      company = { ...company, ...fresh };
      const rp = { address: fresh.profile.address || '', phone: fresh.profile.phone || '', logo: fresh.profile.logo || null, reportColor: fresh.profile.reportColor || '' };
      const remoteProfileHash = hash(rp);
      if (meta.profileChangedAt) profileDirty = true;
      else if (remoteProfileHash !== hash(companyProfileLocal()) || settings.company.name !== fresh.name) {
        settings.company = { ...settings.company, name: fresh.name, ...rp };
        if (!rp.logo) delete settings.company.logo;
        applied = true;
      }
      meta.profileHash = remoteProfileHash;
      if (applied) await persistAll();

      // 2. push our changes
      const cur = localRecords(), rows = [];
      for (const k in meta.changedAt) {
        const at = new Date(meta.changedAt[k]).toISOString();
        if (cur[k]) rows.push({ kind: cur[k].kind, id: cur[k].id, data: cur[k].data, deleted: false, updated_at: at, _k: k, _h: hash(cur[k].data) });
        else { const [kind, ...rest] = k.split('/'); rows.push({ kind, id: rest.join('/'), data: null, deleted: true, updated_at: at, _k: k, _h: DELETED }); }
      }
      for (let i = 0; i < rows.length; i += 200) {
        const batch = rows.slice(i, i + 200);
        await api.push(company.id, batch.map(({ _k, _h, ...r }) => r));
        for (const r of batch) { meta.known[r._k] = r._h; delete meta.changedAt[r._k]; }
      }
      if (profileDirty && ['owner', 'admin'].includes(company.role)) {
        await api.saveCompany(company.id, settings.company.name || company.name, { ...(company.profile || {}), ...companyProfileLocal() });
        meta.profileHash = hash(companyProfileLocal()); company.name = settings.company.name || company.name;
      }
      delete meta.profileChangedAt;

      // 3. photos
      await uploadPhotos();
      meta.lastSync = Date.now(); lastError = '';
      await saveMeta();
      if (applied) refreshScreens();
      return true;
    } catch (e) {
      console.error(e); lastError = friendly(e); await saveMeta();
      if (!quiet) toast('Sync failed: ' + lastError);
      return false;
    } finally { syncing = false; notify(); }
  }
  async function persistAll() { await Promise.all([DB.set('settings', settings), DB.set('trip', trip), DB.set('log', log), DB.set('history', history), DB.set('waterLog', waterLog), DB.set('lastControls', lastControls)].map(safe)); }
  function friendly(e) {
    const m = (e && e.message) || String(e);
    if (/fetch|network|Load failed/i.test(m)) return 'No connection to the server. Will retry.';
    if (/JWT|token|session/i.test(m)) return 'Your sign-in expired. Sign in again.';
    return m;
  }
  function refreshScreens() {
    const vis = document.querySelector('[data-screen]:not([hidden])'); const name = vis && vis.dataset.screen;
    if (name === 'home' && trip) renderHome();
    else if (name === 'setup') {   // keep anything being typed; refresh only synced parts
      $('sCo').value = settings.company.name || ''; $('sCoAddr').value = settings.company.address || ''; $('sCoPhone').value = settings.company.phone || '';
      renderSetupSites(); renderCloudCard();
    }
    else if (name === 'start') openStart();
  }

  async function uploadPhotos() {
    const all = await safe(DB.allPhotos()) || [];
    let n = 0;
    for (const p of all) {
      if (meta.uploaded[p.id]) continue;
      if (n++ >= 40) break;   // keep each sync short; the rest go next time
      await api.uploadPhoto(company.id, p.id, new Uint8Array(p.bytes));
      meta.uploaded[p.id] = 1;
    }
  }
  async function fetchPhoto(id) {
    if (!api || !company || !navigator.onLine) return null;
    try {
      const bytes = await api.downloadPhoto(company.id, id); if (!bytes) return null;
      const dims = await new Promise(res => { const u = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })); const im = new Image(); im.onload = () => { res({ w: im.naturalWidth, h: im.naturalHeight }); URL.revokeObjectURL(u); }; im.onerror = () => res({ w: 1280, h: 960 }); im.src = u; });
      const p = { id, bytes: bytes.buffer, w: dims.w, h: dims.h, at: Date.now() };
      await safe(DB.putPhoto(p)); meta.uploaded[id] = 1;
      return p;
    } catch (e) { console.error(e); return null; }
  }

  /* ---------- account and team actions ---------- */
  async function pickCompany() {
    const list = await api.myCompanies(user.userId);
    const want = meta && meta.companyId;
    company = list.find(c => c.id === want) || list[0] || null;
    if (company && meta.companyId !== company.id) { meta = freshMeta(); meta.companyId = company.id; await saveMeta(); }
    return list;
  }
  async function start() {
    const cfg = window.__ESC_CLOUD_CONFIG || CLOUD_CONFIG;
    if (window.__ESC_FAKE_CLOUD) api = window.__ESC_FAKE_CLOUD;
    else if (cfg.url && cfg.anonKey && window.supabase) api = supabaseApi(cfg);
    if (!api) return;
    await loadMeta();
    try {
      user = await api.session();
      if (user) await pickCompany();
    } catch (e) { console.error(e); lastError = friendly(e); }
    if (api.onAuth) api.onAuth(u => { if (!u && user) { user = null; company = null; notify(); } });
    window.addEventListener('online', () => sync());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
    notify();
    if (company) sync();
  }
  async function sendCode(email) { await api.sendCode(email.trim().toLowerCase()); }
  async function verifyCode(email, code) {
    user = await api.verifyCode(email.trim().toLowerCase(), code.trim());
    await loadMeta(); await pickCompany(); notify();
    if (company) await sync({ quiet: false });
    return user;
  }
  async function signInPassword(email, password) {
    user = await api.signInPassword(email.trim().toLowerCase(), password);
    await loadMeta(); await pickCompany(); notify();
    if (company) await sync({ quiet: false });
    return user;
  }
  async function createCompany(name) {
    const id = await api.createCompany(name, settings.inspector.name || null);
    meta = freshMeta(); meta.companyId = id; await saveMeta();
    await pickCompany();
    // first member: everything on this phone becomes the company's data
    meta.profileChangedAt = Date.now();
    markChanges(); await sync({ quiet: false });
  }
  async function acceptInvite(inv, mode) {
    await api.acceptInvite(inv.id, settings.inspector.name || null);
    meta = freshMeta(); meta.companyId = inv.company_id; await saveMeta();
    if (mode === 'replace') {
      await safe(DB.set('beforeJoinBackup', { settings, log, history, waterLog, lastControls, at: Date.now() }));
      settings.sites = []; log = []; history = {}; waterLog = []; lastControls = {};
      await persistAll();
    }
    await pickCompany();
    markChanges(); await sync({ quiet: false });
  }
  async function signOut() {
    try { await api.signOut(); } catch (e) { console.error(e); }
    user = null; company = null; meta = freshMeta(); await saveMeta(); notify();
  }
  async function leaveCompany() {
    await api.removeMember(company.id, user.userId);
    company = null; meta = freshMeta(); await saveMeta(); await pickCompany(); notify();
  }
  async function deleteAccount() {
    const list = await api.myCompanies(user.userId);
    for (const c of list) if (c.role === 'owner') {
      const mem = await api.members(c.id);
      if (mem.length > 1) throw new Error(`You own ${c.name}, which has other members. Make someone else the owner first.`);
      await api.deleteCompanyPhotos(c.id);
    }
    await api.deleteAccount();
    try { await api.signOut(); } catch (e) { }
    user = null; company = null; meta = freshMeta(); await saveMeta(); notify();
  }

  function notify() { listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); }
  function statusText() {
    if (!user) return 'Not signed in. Everything stays on this phone.';
    if (!company) return `Signed in as ${user.email}. Create or join a company to sync.`;
    if (syncing) return 'Syncing…';
    if (lastError) return lastError;
    const pending = meta ? Object.keys(meta.changedAt).length : 0;
    const ago = meta && meta.lastSync ? agoText(meta.lastSync) : 'not yet';
    return `${company.name}: synced ${ago}` + (pending ? `, ${pending} change${pending > 1 ? 's' : ''} waiting` : '') + '.';
  }
  function agoText(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; }

  return {
    start, sync, changed, fetchPhoto, sendCode, verifyCode, signInPassword, createCompany, acceptInvite, signOut, leaveCompany, deleteAccount, statusText,
    on: fn => listeners.add(fn),
    get enabled() { return !!api; }, get user() { return user; }, get company() { return company; }, get api() { return api; },
    get isAdmin() { return !!company && ['owner', 'admin'].includes(company.role); },
    get error() { return lastError; }, get syncing() { return syncing; }
  };
})();
