/* ESC Filler v2 app */
const APP_VERSION = "2.3.0";
const DEFAULT_SCRIPT_URL = "";
const PHOTO_LONG_SIDE = 1280, PHOTO_QUALITY = 0.72;
// Made-up sample sites so a new user (or an app reviewer) can try the app straight away.
// job number, name, town, province, rule pack, latitude, longitude
const V1_SITES = [
  ['1001', 'Sample Meadows Phase 1', 'Calgary', 'AB', 'calgary', 51.0447, -114.0719],
  ['1002', 'Sample Meadows Phase 2', 'Calgary', 'AB', 'calgary', 51.0447, -114.0719],
  ['2001', 'Sample Ridge Stage 1', 'Airdrie', 'AB', 'airdrie', 51.2917, -114.0144],
  ['3001', 'Sample Creek Estates', 'Cochrane', 'AB', 'cochrane', 51.1894, -114.4672],
  ['4001', 'Sample Lake Commons', 'Chestermere', 'AB', 'chestermere', 51.0389, -113.8236],
  ['5001', 'Sample Business Park', 'Okotoks', 'AB', 'okotoks', 50.7256, -113.9749],
  ['6001', 'Sample Heights Phase 3', 'Edmonton', 'AB', 'edmonton', 53.5461, -113.4938],
  ['7001', 'Sample Gardens', 'Surrey', 'BC', 'surrey', 49.1913, -122.8490]
];

const $ = id => document.getElementById(id);
const P = ESCPacks, R = ESCReport;

/* ---------- storage ---------- */
const DB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('esc-filler-v2', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kv'); d.createObjectStore('photos', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (store, mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode); const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  };
  return {
    get: k => run('kv', 'readonly', s => s.get(k)),
    set: (k, v) => run('kv', 'readwrite', s => s.put(v, k)),
    del: k => run('kv', 'readwrite', s => s.delete(k)),
    photo: id => run('photos', 'readonly', s => s.get(id)),
    putPhoto: p => run('photos', 'readwrite', s => s.put(p)),
    delPhoto: id => run('photos', 'readwrite', s => s.delete(id)),
    allPhotos: () => run('photos', 'readonly', s => s.getAll())
  };
})();
let storageOk = true;
async function safe(p) { try { return await p; } catch (e) { console.error(e); if (storageOk) { storageOk = false; toast("This phone isn't saving progress. Keep this page open until you send."); } } }

/* ---------- state ---------- */
let settings = null;   // {inspector, company, to, scriptUrl, sites:[]}
let trip = null;       // {date, visits:{siteId:visit}}
let log = [];          // deficiency log across trips
let history = {};      // siteId -> [dates]
let waterLog = [];     // water samples across trips
let lastControls = {}; // siteId -> [{control, otherName, location}] from the last closed visit
let weatherCache = {}; // siteId -> {w, at}
const cloudChanged = () => { if (typeof Cloud !== 'undefined') Cloud.changed(); };
const saveSettings = () => { cloudChanged(); return safe(DB.set('settings', settings)); };
const saveTrip = () => { cloudChanged(); return safe(DB.set('trip', trip)); };
const saveLog = () => { cloudChanged(); return safe(DB.set('log', log)); };
const saveHistory = () => { cloudChanged(); return safe(DB.set('history', history)); };
const saveWater = () => { cloudChanged(); return safe(DB.set('waterLog', waterLog)); };
const saveLast = () => { cloudChanged(); return safe(DB.set('lastControls', lastControls)); };

/* ---------- helpers ---------- */
function show(name) { document.querySelectorAll('[data-screen]').forEach(s => s.hidden = s.dataset.screen !== name); window.scrollTo(0, 0); }
let toastTimer;
function toast(msg, ms = 3200) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, ms); }
function busy(on, text) { $('busy').hidden = !on; if (text) $('busyText').textContent = text; }
const pad = n => String(n).padStart(2, '0');
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function nowHM() { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function niceDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function fmtBytes(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function bytesToB64(u) { let s = ''; const CH = 0x8000; for (let i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH)); return btoa(s); }
function b64ToBytes(b64) { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
const siteById = id => settings.sites.find(s => s.id === id);
const siteLabel = s => `${s.jobNo} ${s.name}`;
const initials = n => String(n || '').split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).join('');
const scriptURL = () => (settings.scriptUrl || '').trim();
function el(tag, attrs = {}, text) { const e = document.createElement(tag); for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); } if (text != null) e.textContent = text; return e; }
function chip(label, pressed, onclick, cls) { const c = el('button', { type: 'button', class: 'chip' + (cls ? ' ' + cls : ''), 'aria-pressed': String(!!pressed), onclick }, label); return c; }
function chipRow(container, options, isOn, onPick, cls) {
  container.innerHTML = '';
  for (const o of options) { const v = typeof o === 'string' ? o : o.id; const l = typeof o === 'string' ? o : o.label; container.append(chip(l, isOn(v), () => onPick(v), typeof cls === 'function' ? cls(v) : cls)); }
}
const urlCache = new Map();
async function getPhoto(id) { const p = await safe(DB.photo(id)); if (p) return p; return typeof Cloud !== 'undefined' && Cloud.company ? Cloud.fetchPhoto(id) : null; }
async function photoURL(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const p = await getPhoto(id); if (!p) return '';
  const u = URL.createObjectURL(new Blob([p.bytes], { type: 'image/jpeg' })); urlCache.set(id, u); return u;
}

/* ---------- photos ---------- */
function loadImgEl(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file); const img = new Image(); img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(u), 1000); }; img.onerror = () => rej(new Error('Could not read that image')); img.src = u; }); }
// Date the photo was taken, from the JPEG's EXIF data (DateTimeOriginal), or null.
async function exifTaken(file) {
  try {
    const buf = new DataView(await file.slice(0, 196608).arrayBuffer());
    if (buf.getUint16(0) !== 0xFFD8) return null;
    let off = 2;
    while (off + 4 < buf.byteLength) {
      const marker = buf.getUint16(off), len = buf.getUint16(off + 2);
      if (marker === 0xFFE1 && buf.getUint32(off + 4) === 0x45786966) {
        const t = off + 10, le = buf.getUint16(t) === 0x4949;
        const u16 = o => buf.getUint16(t + o, le), u32 = o => buf.getUint32(t + o, le);
        const readIfd = (o, want) => { const n = u16(o); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; if (u16(e) === want) return e; } return -1; };
        const ifd0 = u32(4); const ptr = readIfd(ifd0, 0x8769); if (ptr < 0) return null;
        const exif = u32(ptr + 8); const e = readIfd(exif, 0x9003); if (e < 0) return null;
        const vo = u32(e + 8); let s = ''; for (let i = 0; i < 19; i++) s += String.fromCharCode(buf.getUint8(t + vo + i));
        const m = s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/); if (!m) return null;
        const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]); return isNaN(d) ? null : d.getTime();
      }
      if ((marker & 0xFF00) !== 0xFF00) break;
      off += 2 + len;
    }
  } catch (e) { }
  return null;
}
async function shrink(file) {
  const taken = await exifTaken(file);
  let src, w, h;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; }
  catch { src = await loadImgEl(file); w = src.naturalWidth; h = src.naturalHeight; }
  const s = Math.min(1, PHOTO_LONG_SIDE / Math.max(w, h)); const cw = Math.round(w * s), ch = Math.round(h * s);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); ctx.drawImage(src, 0, 0, cw, ch);
  if (src.close) src.close();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', PHOTO_QUALITY)); c.width = c.height = 0;
  const rec = { id: uid(), bytes: await blob.arrayBuffer(), w: cw, h: ch, at: Date.now(), taken: taken || (Date.now() - file.lastModified < 600000 ? Date.now() : file.lastModified || null) };
  await safe(DB.putPhoto(rec)); return rec.id;
}
let photoHandler = null;   // function(ids) for the screen that asked for a photo
function askPhoto(gallery, handler) { photoHandler = handler; const inp = gallery ? $('galInput') : $('camInput'); inp.value = ''; inp.click(); }
async function handleFiles(fileList) {
  const files = [...(fileList || [])]; if (!files.length) return;
  busy(true, files.length > 1 ? `Shrinking ${files.length} photos…` : 'Shrinking photo…');
  const ids = [];
  for (const f of files) { try { ids.push(await shrink(f)); } catch (e) { console.error(e); toast("One photo couldn't be read. Try again."); } }
  busy(false);
  const h = photoHandler; photoHandler = null;
  if (h) h(ids);
}
$('camInput').onchange = e => handleFiles(e.target.files);
$('galInput').onchange = e => handleFiles(e.target.files);

/* ---------- weather ---------- */
async function getWeather(site, force) {
  if (!site || site.lat == null) return null;
  const c = weatherCache[site.id];
  if (!force && c && Date.now() - c.at < 30 * 60000) return c.w;
  const r = await fetch(R.weatherURL(site.lat, site.lon), { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const w = R.parseWeather(await r.json());
  weatherCache[site.id] = { w, at: Date.now() };
  return w;
}
async function rainBanners(container) {
  container.innerHTML = '';
  const hits = [];
  await Promise.all(settings.sites.map(async s => {
    try { const w = await getWeather(s); const t = R.rainTrigger(w, s.pack); if (t) hits.push({ s, t }); } catch (e) { /* offline */ }
  }));
  if (hits.length) {
    const b = el('div', { class: 'banner rain' });
    b.append(el('strong', {}, 'Event inspection may be due'));
    for (const h of hits.sort((a, b) => a.s.jobNo.localeCompare(b.s.jobNo))) b.append(el('div', { class: 'small' }, `${siteLabel(h.s)}: ${h.t} (${P.pack(h.s.pack).short} rules)`));
    b.append(el('div', { class: 'small', style: 'margin-top:4px;opacity:.85' }, 'Rain amounts are weather-model estimates for the site location, not a rain gauge.'));
    container.append(b);
  }
}

/* ---------- missing-field checks ---------- */
const FIELD_NAMES = { fileNo: 'municipal file no.', owner: 'owner / developer', escConsultant: 'ESC consultant', drawings: 'ESC drawing(s)', projectStart: 'project start', projectEnd: 'estimated end', professional: 'responsible P.Eng / CPESC', credentials: 'your title and credentials (Setup)' };
function siteMissing(s) {
  const pk = P.pack(s.pack); const out = [];
  for (const f of pk.requiredFields || []) {
    if (f === 'credentials') { if (!settings.inspector.credentials && !settings.inspector.title) out.push(FIELD_NAMES[f]); }
    else if (!s[f]) out.push(FIELD_NAMES[f]);
  }
  return out;
}
function visitMissing(s, v) {
  const out = []; const ck = P.CHECKLISTS[P.pack(s.pack).checklist];
  if (!v.reason) out.push('reason for inspection');
  const unanswered = ck.items.filter((q, i) => !(v.checklist[i] && v.checklist[i].a)).length;
  if (unanswered) out.push(`${unanswered} checklist question${unanswered > 1 ? 's' : ''}`);
  const noNote = ck.items.filter((q, i) => v.checklist[i] && v.checklist[i].a === q.flagOn && !v.checklist[i].note).length;
  if (noNote) out.push(`a note on ${noNote} flagged checklist answer${noNote > 1 ? 's' : ''}`);
  const prevOpen = openLogFor(s.id);
  const unreviewed = prevOpen.filter(l => !(v.follow[l.id] && v.follow[l.id].status)).length;
  if (unreviewed) out.push(`${unreviewed} item${unreviewed > 1 ? 's' : ''} from last time`);
  if (siteWater(s) && P.pack(s.pack).water && !(v.water || []).length && !v.noDischarge) out.push('a water sample (or mark no discharge)');
  if (!v.items.length) out.push('at least one control');
  if (!v.closing) out.push('overall summary');
  return out;
}

/* ---------- setup ---------- */
let setupFrom = 'start';
function openSetup(from) {
  setupFrom = from || (trip ? 'home' : 'start');
  $('setupBack').hidden = !settings.inspector.name;
  $('sName').value = settings.inspector.name || ''; $('sTitle').value = settings.inspector.title || ''; $('sCred').value = settings.inspector.credentials || '';
  $('sCo').value = settings.company.name || ''; $('sCoAddr').value = settings.company.address || ''; $('sCoPhone').value = settings.company.phone || '';
  $('sTo').value = settings.to || ''; $('sScript').value = settings.scriptUrl || '';
  $('sCc').value = settings.cc || ''; $('sDrive').checked = !!settings.driveFiling;
  if (!settings.reportFormat) settings.reportFormat = settings.pdfCopies ? 'both' : 'both';
  renderFormat();
  $('welcome').hidden = !!settings.inspector.name; $('appVersion').textContent = 'v' + APP_VERSION;
  renderCloudCard();
  const lockCo = typeof Cloud !== 'undefined' && Cloud.company && !Cloud.isAdmin;
  ['sCo', 'sCoAddr', 'sCoPhone'].forEach(id => { $(id).disabled = !!lockCo; });
  renderBrand(); renderSignature(); renderSetupSites(); $('setupErr').hidden = true; show('setup');
}
function collectSetup() {
  settings.inspector = { ...settings.inspector, name: $('sName').value.trim(), title: $('sTitle').value.trim(), credentials: $('sCred').value.trim() };
  settings.company = { ...settings.company, name: $('sCo').value.trim(), address: $('sCoAddr').value.trim(), phone: $('sCoPhone').value.trim() };
  settings.to = $('sTo').value.trim(); settings.scriptUrl = $('sScript').value.trim();
  settings.cc = $('sCc').value.trim(); settings.driveFiling = $('sDrive').checked;
}
function renderSetupSites() {
  const box = $('setupSites'); box.innerHTML = '';
  const sorted = [...settings.sites].sort((a, b) => a.jobNo.localeCompare(b.jobNo));
  for (const s of sorted) {
    const b = el('button', { class: 'site', onclick: () => { collectSetup(); openSiteEdit(s.id); } });
    b.append(el('span', { class: 'jobno' }, s.jobNo));
    const n = el('span', { class: 'name' }, s.name); n.append(el('small', {}, P.pack(s.pack).short + (s.lat == null ? ' · no weather location' : '')));
    b.append(n);
    const miss = siteMissing(s);
    b.append(el('span', { class: 'pill ' + (miss.length ? 'warn' : '') }, miss.length ? `${miss.length} to fill` : 'Ready'));
    box.append(b);
  }
  $('siteCount').textContent = settings.sites.length ? `${settings.sites.length} site${settings.sites.length > 1 ? 's' : ''}` : 'None yet';
  $('loadV1').hidden = V1_SITES.every(v => settings.sites.some(s => s.jobNo === v[0]));
}
$('setupSave').onclick = async () => {
  collectSetup();
  if (!settings.inspector.name) { $('setupErr').textContent = 'Enter your name.'; $('setupErr').hidden = false; return; }
  if (settings.scriptUrl && !/^https:\/\/script\.google\.com\//.test(settings.scriptUrl)) { $('setupErr').textContent = 'The email service link should start with https://script.google.com/'; $('setupErr').hidden = false; return; }
  await saveSettings(); toast('Setup saved');
  if (setupFrom === 'home' && trip) renderHome(); else openStart();
};
$('setupBack').onclick = () => { if (setupFrom === 'home' && trip) renderHome(); else openStart(); };
$('addSite').onclick = () => { collectSetup(); openSiteEdit(null); };
$('loadV1').onclick = async () => {
  collectSetup();
  let n = 0;
  for (const [jobNo, name, town, prov, pack, lat, lon] of V1_SITES) {
    if (settings.sites.some(s => s.jobNo === jobNo)) continue;
    settings.sites.push({ id: uid(), jobNo, name, address: town + ', ' + prov, town, pack, lat, lon, sample: true });
    n++;
  }
  await saveSettings(); renderSetupSites(); toast(`Added ${n} sample sites. Delete them once you add your own.`);
};
$('exportSetup').onclick = () => {
  collectSetup();
  const data = { kind: 'esc-filler-setup', version: 2, company: settings.company, sites: settings.sites, scriptUrl: settings.scriptUrl };
  downloadBlob(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), 'ESC_Filler_setup.json');
};
$('importSetup').onclick = () => { $('importInput').value = ''; $('importInput').click(); };
$('importInput').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (data.kind === 'esc-filler-setup') {
      collectSetup();
      settings.company = data.company || settings.company;
      if (data.scriptUrl && !settings.scriptUrl) settings.scriptUrl = data.scriptUrl;
      let added = 0, updated = 0;
      for (const s of data.sites || []) { const i = settings.sites.findIndex(x => x.jobNo === s.jobNo); if (i >= 0) { settings.sites[i] = { ...s, id: settings.sites[i].id }; updated++; } else { settings.sites.push({ ...s, id: uid() }); added++; } }
      await saveSettings(); openSetup(setupFrom); toast(`Imported: ${added} new site(s), ${updated} updated.`);
    } else if (data.kind === 'esc-filler-backup') {
      if (!confirm('Restore this backup? It replaces the setup, open trip and deficiency log on this phone.')) return;
      busy(true, 'Restoring…');
      settings = data.settings; trip = data.trip || null; log = data.log || []; history = data.history || {}; waterLog = data.waterLog || []; lastControls = data.lastControls || {};
      for (const p of data.photos || []) await DB.putPhoto({ id: p.id, w: p.w, h: p.h, at: p.at, bytes: b64ToBytes(p.b64).buffer });
      await saveSettings(); await saveTrip(); await saveLog(); await saveHistory(); await saveWater(); await saveLast();
      busy(false); toast('Backup restored'); boot();
    } else throw new Error('Not an ESC Filler file.');
  } catch (err) { busy(false); toast('Import failed: ' + err.message, 5000); }
};
$('backupAll').onclick = async () => {
  collectSetup(); busy(true, 'Packing backup…');
  const photos = (await DB.allPhotos()).map(p => ({ id: p.id, w: p.w, h: p.h, at: p.at, b64: bytesToB64(new Uint8Array(p.bytes)) }));
  const data = { kind: 'esc-filler-backup', version: 2, at: new Date().toISOString(), settings, trip, log, history, waterLog, lastControls, photos };
  busy(false);
  downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `ESC_Filler_backup_${todayISO()}.json`);
  settings.lastBackup = Date.now(); saveSettings();
};
/* ---------- native (App Store / Play) build helpers ---------- */
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const nativePlugin = n => window.Capacitor.registerPlugin ? window.Capacitor.registerPlugin(n) : window.Capacitor.Plugins[n];
async function nativeShare(files, title, text) {
  const FS = nativePlugin('Filesystem'), Share = nativePlugin('Share'), uris = [];
  for (const f of files) {
    const r = await FS.writeFile({ path: f.name, data: bytesToB64(f.bytes), directory: 'CACHE' });
    uris.push(r.uri);
  }
  await Share.share({ title, text, files: uris, dialogTitle: title });
}
async function blobBytes(blob) { return new Uint8Array(await blob.arrayBuffer()); }
function downloadBlob(blob, name) {
  if (NATIVE) return blobBytes(blob).then(bytes => nativeShare([{ name, bytes }], name, '')).catch(e => { if (!/cancel/i.test(e.message || '')) toast('Could not save: ' + e.message); });
  return downloadBlobWeb(blob, name);
}
function downloadBlobWeb(blob, name) { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

/* ---------- site editor ---------- */
let editSite = null;
function openSiteEdit(id) {
  const s = id ? siteById(id) : { id: uid(), jobNo: '', name: '', pack: 'core', isNew: true };
  editSite = { ...s };
  $('siteEditTitle').textContent = s.isNew ? 'New site' : `${s.jobNo} ${s.name}`;
  $('eJob').value = s.jobNo || ''; $('eName').value = s.name || ''; $('eAddr').value = s.address || '';
  const sel = $('ePack'); sel.innerHTML = '';
  const groups = {};
  for (const k in P.PACKS) { const r = P.PACKS[k].region || 'Other'; (groups[r] = groups[r] || []).push(k); }
  for (const r in groups) groups[r].sort((x, y) => (/baseline/i.test(P.PACKS[y].name) - /baseline/i.test(P.PACKS[x].name)) || P.PACKS[x].name.localeCompare(P.PACKS[y].name));
  const ORDER = ['General', 'Alberta: provincial', 'Alberta: Calgary region', 'Alberta: Edmonton region', 'British Columbia', 'Saskatchewan', 'Manitoba', 'Ontario', 'Quebec', 'Atlantic Canada', 'Territories'];
  const regions = Object.keys(groups).sort((x, y) => (ORDER.indexOf(x) + 1 || 99) - (ORDER.indexOf(y) + 1 || 99));
  for (const r of regions) { const g = el('optgroup', { label: r }); for (const k of groups[r]) { const o = el('option', { value: k }, P.PACKS[k].name); if (k === (s.pack || 'core')) o.selected = true; g.append(o); } sel.append(g); }
  $('eTown').value = s.town || ''; $('eTownResults').innerHTML = '';
  $('eOwner').value = s.owner || ''; $('eContractor').value = s.contractor || ''; $('eConsultant').value = s.escConsultant || '';
  $('eProf').value = s.professional || ''; $('eFile').value = s.fileNo || ''; $('eDrawings').value = s.drawings || '';
  $('eStart').value = s.projectStart || ''; $('eEnd').value = s.projectEnd || '';
  $('eWater').checked = s.water != null ? !!s.water : !!P.pack(s.pack || 'core').water;
  $('eDelete').hidden = !!s.isNew; $('siteErr').hidden = true;
  updateCoords(); updatePackInfo(); show('siteEdit');
}
function updateCoords() { $('eCoords').textContent = editSite.lat != null ? `Weather from ${editSite.town || 'this location'} (${(+editSite.lat).toFixed(3)}, ${(+editSite.lon).toFixed(3)}).` : "Not set. Weather won't fill in for this site."; }
function updatePackInfo() {
  const pk = P.pack($('ePack').value);
  $('ePackHint').textContent = pk.status;
  document.querySelectorAll('#siteEdit .lbl[data-f]').forEach(l => { l.textContent = l.textContent.replace(/ ▲$/, '') + ((pk.requiredFields || []).includes(l.dataset.f) ? ' ▲' : ''); });
  const box = $('ePackBox'); box.innerHTML = '';
  const add = (t, d) => { if (!d) return; box.append(el('dt', {}, t)); box.append(el('dd', {}, d)); };
  add('Inspection frequency', pk.frequency); add('Event trigger', pk.rain.text); add('Melt', pk.melt);
  add('Fix deadline', pk.dueRule); add('Who inspects', pk.qualification); add('Records', pk.retention); add('Winter', pk.winter); add('Stopping inspections', pk.completion);
  (pk.notes || []).forEach((n, i) => add(i ? '' : 'Notes', n));
  if (pk.sources.length) { box.append(el('dt', {}, 'Sources')); pk.sources.forEach(s => { const dd = el('dd'); const a = el('a', { href: s.u, target: '_blank', rel: 'noopener' }, s.t); dd.append(a); box.append(dd); }); }
}
$('ePack').onchange = () => { updatePackInfo(); if (P.pack($('ePack').value).water) $('eWater').checked = true; };
$('eFind').onclick = async () => {
  const q = $('eTown').value.trim(); if (!q) return;
  const box = $('eTownResults'); box.innerHTML = '<span class="hint">Searching…</span>';
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&countryCode=CA`);
    const j = await r.json(); box.innerHTML = '';
    if (!j.results || !j.results.length) { box.innerHTML = '<span class="hint">No match. Try the nearest town.</span>'; return; }
    for (const g of j.results) box.append(chip(`${g.name}, ${g.admin1 || ''}`, false, () => { editSite.lat = g.latitude; editSite.lon = g.longitude; editSite.town = g.name; $('eTown').value = g.name; box.innerHTML = ''; updateCoords(); }));
  } catch (e) { box.innerHTML = '<span class="hint">Couldn\'t search (no signal?).</span>'; }
};
$('eGps').onclick = () => {
  if (!navigator.geolocation) return toast('Location isn\'t available on this phone.');
  navigator.geolocation.getCurrentPosition(p => { editSite.lat = +p.coords.latitude.toFixed(4); editSite.lon = +p.coords.longitude.toFixed(4); editSite.town = editSite.town || 'phone location'; updateCoords(); },
    () => toast('Couldn\'t get the phone\'s location. Use Find instead.'), { timeout: 10000 });
};
$('siteSave').onclick = async () => {
  const s = editSite;
  s.jobNo = $('eJob').value.trim(); s.name = $('eName').value.trim(); s.address = $('eAddr').value.trim(); s.pack = $('ePack').value;
  s.town = $('eTown').value.trim() || s.town; s.owner = $('eOwner').value.trim(); s.contractor = $('eContractor').value.trim();
  s.escConsultant = $('eConsultant').value.trim(); s.professional = $('eProf').value.trim(); s.fileNo = $('eFile').value.trim();
  s.drawings = $('eDrawings').value.trim(); s.projectStart = $('eStart').value; s.projectEnd = $('eEnd').value;
  s.water = $('eWater').checked;
  if (!s.jobNo || !s.name) { $('siteErr').textContent = 'Enter the job number and project name.'; $('siteErr').hidden = false; return; }
  if (settings.sites.some(x => x.jobNo === s.jobNo && x.id !== s.id)) { $('siteErr').textContent = 'Another site already uses that job number.'; $('siteErr').hidden = false; return; }
  const isNew = s.isNew; delete s.isNew;
  const i = settings.sites.findIndex(x => x.id === s.id);
  if (i >= 0) settings.sites[i] = s; else settings.sites.push(s);
  delete weatherCache[s.id];
  await saveSettings(); toast(isNew ? 'Site added' : 'Site saved'); openSetup(setupFrom);
};
$('siteEditBack').onclick = () => openSetup(setupFrom);
$('eDelete').onclick = async () => {
  const hasLog = log.some(l => l.siteId === editSite.id && l.status !== 'Fixed');
  if (!confirm(`Remove ${editSite.jobNo} ${editSite.name}?` + (hasLog ? ' It still has open deficiencies in the log; they stay in the log.' : ''))) return;
  settings.sites = settings.sites.filter(x => x.id !== editSite.id);
  if (trip && trip.visits[editSite.id]) { delete trip.visits[editSite.id]; await saveTrip(); }
  await saveSettings(); openSetup(setupFrom);
};

/* ---------- tips: install, backup, storage ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const isStandalone = () => NATIVE || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function renderTips(box) {
  box.innerHTML = '';
  if (!isStandalone() && box.id === 'startTips' && !settings.hideInstallTip) {
    const b = el('div', { class: 'banner info small' });
    b.append(el('strong', {}, 'Install it on your phone. '));
    b.append(document.createTextNode(isIOS() ? 'In Safari tap Share, then "Add to Home Screen". It then works with no signal and your data is kept safely.' : 'It then opens like an app and works with no signal.'));
    const acts = el('div', { class: 'row', style: 'margin-top:8px;gap:8px' });
    if (installEvt) acts.append(el('button', { class: 'btn ghost inline', type: 'button', onclick: async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; renderTips(box); } }, 'Install'));
    acts.append(el('button', { class: 'btn ghost inline', type: 'button', onclick: () => { settings.hideInstallTip = true; saveSettings(); renderTips(box); } }, 'Not now'));
    b.append(acts);
    box.append(b);
  }
  const days = settings.lastBackup ? (Date.now() - settings.lastBackup) / 864e5 : Infinity;
  const cloudBacked = typeof Cloud !== 'undefined' && Cloud.company && !Cloud.error;
  if (log.length && days > 14 && !cloudBacked) {
    const b = el('div', { class: 'banner rain small' });
    b.append(el('strong', {}, 'Back up your deficiency log. '));
    b.append(document.createTextNode(settings.lastBackup ? `Last backup ${Math.floor(days)} days ago. ` : 'It only lives on this phone. '));
    b.append(el('a', { href: '#', onclick: e => { e.preventDefault(); openSetup(trip ? 'home' : 'start'); } }, 'Back up in Setup'));
    box.append(b);
  }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if (!NATIVE && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- start ---------- */
function openStart() {
  $('tDate').value = todayISO(); $('startErr').hidden = true;
  show('start');
  renderTips($('startTips'));
  rainBanners($('startBanners'));
}
$('startSetup').onclick = () => openSetup('start');
$('startGo').onclick = async () => {
  if (!settings.inspector.name) { openSetup('start'); toast('Enter your name first.'); return; }
  if (!settings.sites.length) { openSetup('start'); toast('Add your sites first.'); return; }
  trip = { date: $('tDate').value || todayISO(), visits: {}, startedAt: Date.now() };
  await saveTrip(); renderHome();
};

/* ---------- home ---------- */
function openLogFor(siteId) { return log.filter(l => l.siteId === siteId && (l.status === 'Open' || l.status === 'Partly fixed')); }
function renderHome() {
  $('hDate').textContent = niceDate(trip.date);
  $('hName').textContent = settings.inspector.name + ([settings.inspector.title, settings.inspector.credentials].filter(Boolean).length ? ', ' + [settings.inspector.title, settings.inspector.credentials].filter(Boolean).join(', ') : '');
  const box = $('homeSites'); box.innerHTML = '';
  const sorted = [...settings.sites].sort((a, b) => a.jobNo.localeCompare(b.jobNo));
  for (const s of sorted) {
    const v = trip.visits[s.id];
    const b = el('button', { class: 'site', onclick: () => openVisit(s.id) });
    b.append(el('span', { class: 'jobno' }, s.jobNo));
    const n = el('span', { class: 'name' }, s.name);
    const open = openLogFor(s.id).length;
    n.append(el('small', {}, `${P.pack(s.pack).short}${open ? ` · ${open} open from before` : ''}`));
    b.append(n);
    if (v) {
      const miss = visitMissing(s, v);
      b.append(el('span', { class: 'pill ' + (miss.length ? 'warn' : '') }, miss.length ? `${v.items.length} logged · ${miss.length} to do` : `${v.items.length} logged ✓`));
    } else b.append(el('span', { class: 'pill grey' }, 'Not visited'));
    box.append(b);
  }
  show('home');
  renderTips($('homeTips'));
  rainBanners($('homeBanners'));
}
$('homeSetup').onclick = () => openSetup('home');
$('homeFinish').onclick = $('homeFinish2').onclick = () => openFinish();

/* quick photo from home: photo -> pick site -> item */
let quickQueue = [];
$('takePhoto').onclick = () => askPhoto(false, ids => { quickQueue.push(...ids); nextQuick(); });
$('pickPhoto').onclick = () => askPhoto(true, ids => { quickQueue.push(...ids); nextQuick(); });
let lastSiteId = null;
async function nextQuick() {
  if (!quickQueue.length) return;
  const pid = quickQueue[0];
  $('pickerImg').src = await photoURL(pid);
  const box = $('pickerSites'); box.innerHTML = '';
  const sorted = [...settings.sites].sort((a, b) => (b.id === lastSiteId) - (a.id === lastSiteId) || a.jobNo.localeCompare(b.jobNo));
  for (const s of sorted) {
    const b = el('button', { class: 'site', onclick: () => { quickQueue.shift(); lastSiteId = s.id; ensureVisit(s.id); openItem(s.id, null, [pid]); } });
    b.append(el('span', { class: 'jobno' }, s.jobNo)); b.append(el('span', { class: 'name' }, s.name));
    if (s.id === lastSiteId) b.append(el('span', { class: 'pill' }, 'Last site'));
    box.append(b);
  }
  show('picker');
}
$('pickerBack').onclick = () => { if (confirm('Discard this photo?')) { quickQueue.shift(); if (quickQueue.length) nextQuick(); else renderHome(); } };

/* ---------- visit ---------- */
let curSite = null;
function ensureVisit(siteId) {
  if (trip.visits[siteId]) return trip.visits[siteId];
  const s = siteById(siteId);
  const h = history[siteId] || [];
  const v = { siteId, reason: '', timeIn: nowHM(), timeOut: '', weather: '', rain24: null, rain48: null, ground: '', stage: [], status: 'Active', attendees: '',
    notifiedWho: '', notifiedWhen: '', checklist: [], items: [], follow: {}, water: [], noDischarge: false, closing: '', closingTouched: false, closingNote: '', prevDate: h.length ? h[h.length - 1] : '' };
  // Suggest the event reason if a trigger is met
  const c = weatherCache[siteId]; if (c && R.rainTrigger(c.w, s.pack)) v.reason = 'After rain event';
  trip.visits[siteId] = v; saveTrip();
  return v;
}
function openVisit(siteId) {
  curSite = siteById(siteId); const v = ensureVisit(siteId); const s = curSite; const pk = P.pack(s.pack);
  $('vTitle').textContent = `${s.jobNo} ${s.name}`;
  chipRow($('vReason'), P.REASONS, x => v.reason === x, x => { v.reason = x; saveTrip(); openVisitRefresh(); });
  $('vIn').value = v.timeIn; $('vOut').value = v.timeOut;
  $('vWeather').value = v.weather; $('vAttend').value = v.attendees;
  renderGroundChips(v); renderStageChips(v); renderStatusChips(v);
  $('vNotifiedWrap').hidden = !pk.recordNotified; $('vNotWho').value = v.notifiedWho; $('vNotWhen').value = v.notifiedWhen;
  $('vCkName').textContent = P.CHECKLISTS[pk.checklist].name;
  $('vAllCtlHint').textContent = pk.allControls ? `${pk.short} expects every control on the ESC drawing to be listed with a photo, including ones that are working.` : 'Log each deficiency. Logging working controls too is good practice.';
  $('vClosingNote').value = v.closingNote;
  renderVisitBody(); show('visit');
  if (!v.weather) loadVisitWeather(false);
  else $('vWeatherHint').textContent = v.rainSource ? `From ${v.rainSource}. You can edit it.` : '';
  const w = weatherCache[s.id]; const t = w && R.rainTrigger(w.w, s.pack);
  $('vRain').innerHTML = ''; if (t) $('vRain').append(el('div', { class: 'banner rain' }, `Rain trigger met: ${t}. If this is the post-rain visit, pick "After rain event".`));
}
function openVisitRefresh() { const v = trip.visits[curSite.id]; chipRow($('vReason'), P.REASONS, x => v.reason === x, x => { v.reason = x; saveTrip(); openVisitRefresh(); }); renderMissing(); }
function renderGroundChips(v) { chipRow($('vGround'), P.GROUND, x => v.ground === x, x => { v.ground = v.ground === x ? '' : x; saveTrip(); renderGroundChips(v); }); }
function renderStageChips(v) { chipRow($('vStage'), P.STAGES, x => v.stage.includes(x), x => { v.stage = v.stage.includes(x) ? v.stage.filter(y => y !== x) : [...v.stage, x]; saveTrip(); renderStageChips(v); }); }
function renderStatusChips(v) { chipRow($('vStatus'), P.SITE_STATUS, x => v.status === x, x => { v.status = x; saveTrip(); renderStatusChips(v); }); }
async function loadVisitWeather(force) {
  const v = trip.visits[curSite.id]; const hint = $('vWeatherHint');
  if (curSite.lat == null) { hint.textContent = 'No weather location for this site (set it in Setup). Type the weather in.'; return; }
  hint.textContent = 'Getting weather…';
  try {
    const w = await getWeather(curSite, force);
    v.weather = w.text; v.rain24 = w.rain24; v.rain48 = w.rain48; v.temp = w.temp; v.rainSource = `Open-Meteo model estimate for ${curSite.town || 'the site'}`;
    $('vWeather').value = v.weather; hint.textContent = `From ${v.rainSource}. You can edit it.`; saveTrip();
  } catch (e) { hint.textContent = "Couldn't get the weather (no signal?). Type it in or tap Refresh."; }
}
$('vWeatherRefresh').onclick = () => loadVisitWeather(true);
['vIn', 'vOut', 'vWeather', 'vAttend', 'vNotWho', 'vNotWhen', 'vClosingNote'].forEach(id => $(id).addEventListener('input', () => {
  const v = trip.visits[curSite.id]; if (!v) return;
  const map = { vIn: 'timeIn', vOut: 'timeOut', vWeather: 'weather', vAttend: 'attendees', vNotWho: 'notifiedWho', vNotWhen: 'notifiedWhen', vClosingNote: 'closingNote' };
  v[map[id]] = $(id).value; saveTrip();
}));

function suggestedClosing(s, v) {
  const ck = P.CHECKLISTS[P.pack(s.pack).checklist];
  const bad = v.items.some(i => ['damaged', 'missing', 'incorrect'].includes(i.condition) || (i.offsite && i.offsite !== 'none'));
  const flagged = ck.items.some((q, i) => v.checklist[i] && v.checklist[i].a === q.flagOn);
  const waterBad = (v.water || []).some(x => (x.flags || []).length);
  if (bad || flagged || waterBad) return P.CLOSING[2];
  const minor = v.items.some(i => i.condition === 'maint') || openLogFor(s.id).some(l => !v.follow[l.id] || v.follow[l.id].status !== 'Fixed');
  return minor ? P.CLOSING[1] : P.CLOSING[0];
}
function renderVisitBody() {
  const s = curSite, v = trip.visits[s.id], pk = P.pack(s.pack);
  // previous items
  const prev = openLogFor(s.id); const pb = $('vPrev'); pb.innerHTML = '';
  $('vPrevCount').textContent = prev.length ? `${prev.length} open` : '';
  if (!prev.length) pb.append(el('p', { class: 'muted small', style: 'margin-top:8px' }, v.prevDate ? 'Nothing left open from the last inspection.' : 'No earlier inspections recorded in this app for this site.'));
  for (const l of prev) {
    const f = v.follow[l.id] || {};
    const b = el('button', { class: 'entry', onclick: () => openFollow(l.id) });
    const img = el('img', { alt: '' }); const pid = f.photoId || (l.photoIds || [])[0]; if (pid) photoURL(pid).then(u => img.src = u); b.append(img);
    const t = el('div', { class: 't' });
    t.append(el('strong', {}, `${l.ref} ${P.control(l.control).name}${l.location ? ' · ' + l.location : ''}`));
    t.append(el('span', {}, `Found ${R.fmtDate(l.found)} · due ${R.fmtDate(l.due) || '—'}`));
    const st = el('span'); st.append(el('span', { class: 'pill ' + (f.status === 'Fixed' ? '' : f.status ? 'warn' : 'grey') }, f.status || 'Check status')); t.append(st);
    b.append(t); pb.append(b);
  }
  // checklist
  const ck = P.CHECKLISTS[pk.checklist]; const cb = $('vChecklist'); cb.innerHTML = '';
  ck.items.forEach((q, i) => {
    const a = v.checklist[i] || {}; const flagged = a.a && a.a === q.flagOn;
    const wrap = el('div', { class: 'q' + (flagged ? ' flag' : '') });
    wrap.append(el('div', { class: 'qt' }, `${i + 1}. ${q.q}`));
    const chips = el('div', { class: 'chips' });
    for (const ans of ['Yes', 'No', 'N/A']) chips.append(chip(ans, a.a === ans, () => { v.checklist[i] = { ...(v.checklist[i] || {}), a: ans }; saveTrip(); renderVisitBody(); }, ans === q.flagOn ? 'warn' : ''));
    wrap.append(chips);
    if (flagged || a.note) {
      const inp = el('input', { type: 'text', placeholder: flagged ? 'Note required: what and where' : 'Note' }); inp.value = a.note || ''; inp.style.marginTop = '8px';
      inp.oninput = () => { v.checklist[i] = { ...(v.checklist[i] || {}), note: inp.value }; saveTrip(); renderMissing(); };
      wrap.append(inp);
    }
    cb.append(wrap);
  });
  // water
  renderWater();
  // controls from last visit not yet logged today
  const key = c => `${c.control}|${(c.otherName || '').toLowerCase()}|${(c.location || '').toLowerCase()}`;
  const done = new Set(v.items.map(key));
  const remaining = (lastControls[s.id] || []).filter(c => !done.has(key(c)));
  $('vLast').hidden = !remaining.length;
  const lc = $('vLastChips'); lc.innerHTML = '';
  remaining.forEach(c => lc.append(chip(`${c.control === 'other' ? c.otherName : P.control(c.control).name} · ${c.location}`, false, () => openItem(s.id, null, [], c))));
  // items
  const ib = $('vItems'); ib.innerHTML = '';
  $('vItemCount').textContent = v.items.length ? `${v.items.length} logged, ${v.items.filter(i => i.condition !== 'ok').length} deficienc${v.items.filter(i => i.condition !== 'ok').length === 1 ? 'y' : 'ies'}` : '';
  v.items.forEach((it, k) => {
    const b = el('button', { class: 'entry', onclick: () => openItem(s.id, it.id) });
    const img = el('img', { alt: '' }); if (it.photoIds[0]) photoURL(it.photoIds[0]).then(u => img.src = u); b.append(img);
    const t = el('div', { class: 't' });
    t.append(el('strong', {}, `N${k + 1} ${it.control === 'other' ? (it.otherName || 'Other') : P.control(it.control).name}`));
    t.append(el('span', {}, it.location || ''));
    const st = el('span'); st.append(el('span', { class: 'pill ' + (it.condition === 'ok' ? '' : 'warn') }, P.condition(it.condition).label));
    if (it.due && it.condition !== 'ok') st.append(document.createTextNode(' due ' + R.fmtDate(it.due)));
    t.append(st); b.append(t); ib.append(b);
  });
  // closing
  const sug = suggestedClosing(s, v);
  if (!v.closingTouched) v.closing = v.items.length || Object.keys(v.follow).length || v.checklist.length ? sug : '';
  chipRow($('vClosing'), P.CLOSING, x => v.closing === x, x => { v.closing = x; v.closingTouched = true; saveTrip(); renderVisitBody(); }, x => x === P.CLOSING[2] ? 'warn' : '');
  $('vClosingHint').textContent = v.closingTouched && v.closing !== sug ? `Based on your entries the app would pick: "${sug}".` : (v.closing ? 'Picked from your entries. Tap to change.' : '');
  renderMissing();
}
const siteWater = s => s.water != null ? !!s.water : !!P.pack(s.pack).water;
function stormActive(s, v) { const pk = P.pack(s.pack); const amt = pk.rain.hours >= 48 ? v.rain48 : v.rain24; return amt != null && amt >= pk.rain.mm; }
function renderWater() {
  const s = curSite, v = trip.visits[s.id], pk = P.pack(s.pack);
  v.water = v.water || [];
  $('vWaterWrap').hidden = !siteWater(s);
  if (!siteWater(s)) return;
  $('vWaterHint').textContent = pk.water ? `${pk.short} limits: ${pk.water.text}.` + (stormActive(s, v) ? ' Storm allowance applied (rain trigger met).' : '') : 'No limits set for this municipality; values are recorded only.';
  $('vWaterCount').textContent = v.water.length ? `${v.water.length} sample${v.water.length > 1 ? 's' : ''}` : (v.noDischarge ? 'No discharge' : '');
  $('vNoDischarge').setAttribute('aria-pressed', String(!!v.noDischarge));
  const box = $('vWater'); box.innerHTML = '';
  v.water.forEach((x, i) => {
    const card = el('div', { class: 'card' });
    const mk = (key, label, type, ph, mode) => { const l = el('label', { class: 'field', style: 'margin-top:8px' }); l.append(el('span', { class: 'lbl small' }, label)); const inp = el('input', { type, placeholder: ph || '' }); if (mode) inp.setAttribute('inputmode', mode); inp.value = x[key] || ''; inp.oninput = () => { x[key] = inp.value; x.flags = P.waterCheck(x, s.pack, stormActive(s, v)); saveTrip(); flag.textContent = x.flags.length ? 'Exceeds: ' + x.flags.join('; ') : (pk.water ? 'Within limits' : ''); flag.className = 'pill ' + (x.flags.length ? 'warn' : ''); }; l.append(inp); return l; };
    card.append(mk('point', 'Sample point', 'text', 'e.g. MP-1 pond outlet'));
    const r1 = el('div', { class: 'row' }); r1.append(mk('time', 'Time', 'time'), mk('ntu', 'Turbidity (NTU)', 'text', '', 'decimal'), mk('ph', 'pH', 'text', '', 'decimal'));
    card.append(r1);
    if (pk.water && pk.water.tss != null) card.append(mk('tss', 'TSS (mg/L)', 'text', '', 'decimal'));
    card.append(mk('note', 'Note', 'text', 'e.g. clear, background 8 NTU'));
    const foot = el('div', { class: 'row', style: 'align-items:center;margin-top:8px' });
    const flag = el('span', { class: 'pill ' + ((x.flags || []).length ? 'warn' : '') }, (x.flags || []).length ? 'Exceeds: ' + x.flags.join('; ') : (pk.water ? 'Within limits' : ''));
    foot.append(flag, el('button', { class: 'btn danger inline', type: 'button', onclick: () => { v.water.splice(i, 1); saveTrip(); renderVisitBody(); } }, 'Remove'));
    card.append(foot); box.append(card);
  });
}
$('vWaterAdd').onclick = () => { const v = trip.visits[curSite.id]; v.water = v.water || []; v.water.push({ point: '', time: nowHM(), ntu: '', ph: '', tss: '', note: '', flags: [] }); v.noDischarge = false; saveTrip(); renderVisitBody(); };
$('vNoDischarge').onclick = () => { const v = trip.visits[curSite.id]; v.noDischarge = !v.noDischarge; saveTrip(); renderVisitBody(); };

function renderMissing() {
  const s = curSite, v = trip.visits[s.id]; const box = $('vMissing'); box.innerHTML = '';
  const sm = siteMissing(s), vm = visitMissing(s, v);
  if (sm.length || vm.length) {
    const d = el('div', { class: 'missing' });
    if (vm.length) d.append(el('div', {}, 'Still to do: ' + vm.join(', ') + '.'));
    if (sm.length) { const x = el('div', { style: vm.length ? 'margin-top:4px' : '' }, `${P.pack(s.pack).short} also requires: ${sm.join(', ')}. `); const a = el('a', { href: '#', onclick: e => { e.preventDefault(); openSetup('home'); collectSetup(); openSiteEdit(s.id); } }, 'Edit site'); x.append(a); d.append(x); }
    box.append(d);
  }
}
$('vCkAllYes').onclick = () => {
  const v = trip.visits[curSite.id]; const ck = P.CHECKLISTS[P.pack(curSite.pack).checklist];
  ck.items.forEach((q, i) => { if (!(v.checklist[i] && v.checklist[i].a)) v.checklist[i] = { ...(v.checklist[i] || {}), a: q.flagOn === 'No' ? 'Yes' : 'No' }; });
  saveTrip(); renderVisitBody();
};
$('vAddPhoto').onclick = () => askPhoto(false, ids => { if (ids.length) openItem(curSite.id, null, ids); });
$('vAddNoPhoto').onclick = () => openItem(curSite.id, null, []);
$('visitBack').onclick = () => renderHome();
$('visitDone').onclick = () => {
  const v = trip.visits[curSite.id];
  if (!v.timeOut) { v.timeOut = nowHM(); saveTrip(); }
  const miss = visitMissing(curSite, v);
  if (miss.length) toast('Saved. Still to do: ' + miss.join(', '), 4500);
  renderHome();
};

/* ---------- item ---------- */
let draft = null, draftSiteId = null;
function openItem(siteId, itemId, photoIds, prefill) {
  draftSiteId = siteId; curSite = siteById(siteId);
  const v = ensureVisit(siteId); const s = curSite;
  const existing = itemId ? v.items.find(i => i.id === itemId) : null;
  draft = existing ? JSON.parse(JSON.stringify(existing)) : { id: uid(), isNew: true, control: '', otherName: '', location: '', condition: '', issues: [], offsite: 'none', description: '', descTouched: false, action: '', actTouched: false, priority: '', priTouched: false, due: '', dueTouched: false, responsible: s.contractor || '', note: '', photoIds: photoIds || [], ...(prefill ? { control: prefill.control, otherName: prefill.otherName || '', location: prefill.location || '' } : {}) };
  $('iTitle').textContent = existing ? 'Edit control' : 'New control';
  $('iDelete').hidden = !existing; $('itemErr').hidden = true;
  $('iQueue').hidden = !quickQueue.length; $('iQueue').textContent = quickQueue.length ? `${quickQueue.length} more photo${quickQueue.length > 1 ? 's' : ''} waiting after this one` : '';
  $('iLoc').value = draft.location; $('iOther').value = draft.otherName; $('iNote').value = draft.note; $('iResp').value = draft.responsible;
  // recent locations at this site
  const recent = [...new Set([...v.items.map(i => i.location), ...openLogFor(siteId).map(l => l.location)].filter(Boolean))].slice(0, 6);
  const rl = $('iLocRecent'); rl.innerHTML = '';
  recent.forEach(loc => rl.append(chip(loc, false, () => { $('iLoc').value = loc; draft.location = loc; redraft(); })));
  renderItem(); show('item');
}
function renderItem() {
  const d = draft; const pk = P.pack(curSite.pack);
  // photos
  const pb = $('iPhotos'); pb.innerHTML = '';
  d.photoIds.forEach(pid => { const w = el('div', { class: 'ph' }); const img = el('img', { alt: '' }); photoURL(pid).then(u => img.src = u); w.append(img);
    w.append(el('button', { class: 'x', type: 'button', onclick: () => { d.photoIds = d.photoIds.filter(x => x !== pid); renderItem(); } }, '×')); pb.append(w); });
  // control types grouped
  const cb = $('iControl'); cb.innerHTML = '';
  let grp = '';
  let row;
  for (const c of P.CONTROLS) {
    if (c.group !== grp) { grp = c.group; cb.append(el('div', { class: 'grp' }, grp)); row = el('div', { class: 'chips' }); cb.append(row); }
    row.append(chip(c.name, d.control === c.id, () => { if (d.control !== c.id) d.issues = []; d.control = c.id; redraft(); renderItem(); }));
  }
  if (d.control) { // collapse to the chosen one to save scrolling
    cb.innerHTML = ''; const r2 = el('div', { class: 'chips' });
    r2.append(chip(P.control(d.control).name, true, () => { d.control = ''; renderItem(); }));
    r2.append(el('span', { class: 'hint', style: 'align-self:center' }, 'Tap to change'));
    cb.append(r2);
  }
  $('iOther').hidden = d.control !== 'other';
  chipRow($('iCond'), P.CONDITIONS, x => d.condition === x, x => { d.condition = x; if (x === 'ok') { d.issues = []; d.offsite = 'none'; } redraft(); renderItem(); }, x => x === 'ok' ? '' : 'warn');
  const c = P.control(d.control);
  $('iIssuesWrap').hidden = !d.control || d.condition === 'ok' || !c.issues.length;
  chipRow($('iIssues'), c.issues.map(i => ({ id: i[0], label: i[1] })), x => d.issues.includes(x), x => { d.issues = d.issues.includes(x) ? d.issues.filter(y => y !== x) : [...d.issues, x]; redraft(); renderItem(); }, 'warn');
  $('iOffWrap').hidden = d.condition === 'ok' || !d.condition;
  chipRow($('iOff'), P.OFFSITE, x => d.offsite === x, x => { d.offsite = x; redraft(); renderItem(); }, x => x === 'none' ? '' : 'warn');
  $('iDesc').value = d.description; $('iAct').value = d.action;
  const isDef = d.condition && d.condition !== 'ok';
  $('iDefWrap').hidden = !isDef;
  chipRow($('iPri'), P.PRIORITIES.filter(p => p.id !== 'info'), x => d.priority === x, x => { d.priority = x; d.priTouched = true; if (!d.dueTouched) d.due = P.dueDate(trip.date, curSite.pack, x); renderItem(); }, x => x === 'urgent' ? 'warn' : '');
  $('iDue').value = d.due;
  $('iDueHint').textContent = pk.dueRule || `Default due dates: urgent ${pk.dueHours.urgent} h, high ${pk.dueHours.high} h, routine ${pk.dueHours.routine / 24} days.`;
  const trig = pk.triggers[d.control] || (pk.inherits && P.pack(pk.inherits).triggers[d.control]);
  $('iTrig').hidden = !trig; $('iTrigText').textContent = trig ? `${pk.inherits && !pk.triggers[d.control] ? P.pack(pk.inherits).short + ' guideline (followed by ' + pk.short + '): ' : ''}${trig}` : '';
}
function redraft() {
  const d = draft;
  d.location = $('iLoc').value.trim(); d.otherName = $('iOther').value.trim();
  if (!d.control || !d.condition) return;
  if (!d.descTouched) d.description = P.draftDescription(d);
  if (!d.actTouched) d.action = P.draftAction(d);
  if (!d.priTouched) d.priority = P.defaultPriority(d);
  if (!d.dueTouched) d.due = P.dueDate(trip.date, curSite.pack, d.priority);
}
$('iLoc').oninput = () => { redraft(); $('iDesc').value = draft.description; };
$('iOther').oninput = () => { redraft(); $('iDesc').value = draft.description; };
$('iDesc').oninput = () => { draft.description = $('iDesc').value; draft.descTouched = true; };
$('iAct').oninput = () => { draft.action = $('iAct').value; draft.actTouched = true; };
$('iDue').onchange = () => { draft.due = $('iDue').value; draft.dueTouched = true; };
$('iAddPhoto').onclick = () => askPhoto(false, ids => { draft.photoIds.push(...ids); renderItem(); show('item'); });
$('iAddGal').onclick = () => askPhoto(true, ids => { draft.photoIds.push(...ids); renderItem(); show('item'); });
$('itemBack').onclick = () => {
  if (draft.isNew && (draft.control || draft.photoIds.length) && !confirm('Discard this control?')) return;
  draft = null; afterItem();
};
function afterItem() { if (quickQueue.length) nextQuick(); else openVisit(draftSiteId); }
$('itemSave').onclick = async () => {
  const d = draft; d.location = $('iLoc').value.trim(); d.otherName = $('iOther').value.trim(); d.note = $('iNote').value.trim(); d.responsible = $('iResp').value.trim();
  d.description = $('iDesc').value.trim(); d.action = $('iAct').value.trim();
  const miss = [];
  if (!d.control) miss.push('control type'); if (d.control === 'other' && !d.otherName) miss.push('name of the control');
  if (!d.location) miss.push('location'); if (!d.condition) miss.push('condition');
  if (d.condition && d.condition !== 'ok' && !d.action) miss.push('corrective action');
  if (miss.length) { $('itemErr').textContent = 'Fill in ' + miss.join(', ') + '.'; $('itemErr').hidden = false; return; }
  if (!d.photoIds.length && !confirm('Save without a photo? Most municipalities expect a photo of each control.')) return;
  if (d.condition === 'ok') { d.priority = 'info'; d.due = ''; d.action = 'None.'; }
  const v = trip.visits[draftSiteId]; const isNew = d.isNew; delete d.isNew;
  const i = v.items.findIndex(x => x.id === d.id);
  if (i >= 0) v.items[i] = d; else v.items.push(d);
  await saveTrip(); toast(isNew ? 'Saved' : 'Changes saved'); draft = null; afterItem();
};
$('iDelete').onclick = async () => {
  if (!confirm('Delete this control and its photos?')) return;
  const v = trip.visits[draftSiteId]; v.items = v.items.filter(x => x.id !== draft.id);
  for (const pid of draft.photoIds) await safe(DB.delPhoto(pid));
  await saveTrip(); draft = null; afterItem();
};

/* ---------- follow-up ---------- */
let follow = null;
function openFollow(logId) {
  const l = log.find(x => x.id === logId); const v = trip.visits[curSite.id];
  follow = { logId, ...(v.follow[logId] || { status: '', note: '', photoId: '' }) };
  const info = $('fInfo'); info.innerHTML = '';
  info.append(el('strong', {}, `${l.ref} ${l.control === 'other' ? l.otherName : P.control(l.control).name} · ${l.location}`));
  info.append(el('p', { class: 'small', style: 'margin:6px 0 0' }, l.description));
  info.append(el('p', { class: 'small muted', style: 'margin:4px 0 0' }, `Needed: ${l.action}  Found ${R.fmtDate(l.found)}, due ${R.fmtDate(l.due) || '—'}${l.responsible ? ', by ' + l.responsible : ''}.`));
  const ph = el('div', { class: 'photos' }); (l.photoIds || []).forEach(pid => { const img = el('img', { alt: '' }); photoURL(pid).then(u => img.src = u); ph.append(img); }); info.append(ph);
  $('fNote').value = follow.note || ''; $('followErr').hidden = true;
  renderFollow(); show('follow');
}
function renderFollow() {
  chipRow($('fStatus'), ['Fixed', 'Partly fixed', 'Still open', 'No longer applicable'], x => follow.status === x, x => { follow.status = x; renderFollow(); }, x => x === 'Fixed' ? '' : 'warn');
  const pb = $('fPhoto'); pb.innerHTML = '';
  if (follow.photoId) { const w = el('div', { class: 'ph' }); const img = el('img', { alt: '' }); photoURL(follow.photoId).then(u => img.src = u); w.append(img); w.append(el('button', { class: 'x', type: 'button', onclick: () => { follow.photoId = ''; renderFollow(); } }, '×')); pb.append(w); }
}
$('fAddPhoto').onclick = () => askPhoto(false, ids => { if (ids[0]) follow.photoId = ids[0]; renderFollow(); show('follow'); });
$('fAddGal').onclick = () => askPhoto(true, ids => { if (ids[0]) follow.photoId = ids[0]; renderFollow(); show('follow'); });
$('followBack').onclick = () => openVisit(curSite.id);
$('followSave').onclick = async () => {
  follow.note = $('fNote').value.trim();
  if (!follow.status) { $('followErr').textContent = 'Pick the status.'; $('followErr').hidden = false; return; }
  if (follow.status === 'Fixed' && !follow.photoId) { $('followErr').textContent = 'Take an "after" photo to mark it Fixed.'; $('followErr').hidden = false; return; }
  const v = trip.visits[curSite.id]; const { logId, ...rest } = follow; v.follow[logId] = rest;
  await saveTrip(); openVisit(curSite.id);
};

/* ---------- build reports ---------- */
async function photoForReport(pid) { const p = await getPhoto(pid); return p ? { bytes: new Uint8Array(p.bytes), w: p.w, h: p.h, taken: p.taken || null } : null; }
async function reportFor(s) {
  const v = trip.visits[s.id];
  const items = [];
  for (let k = 0; k < v.items.length; k++) {
    const it = v.items[k];
    items.push({ ...it, ref: 'N' + (k + 1), photos: (await Promise.all(it.photoIds.map(photoForReport))).filter(Boolean) });
  }
  const previous = [];
  for (const l of openLogFor(s.id)) {
    const f = v.follow[l.id] || {};
    previous.push({ ref: l.ref, controlName: l.control === 'other' ? l.otherName : P.control(l.control).name, location: l.location, found: l.found,
      status: f.status || 'Not checked', corrected: f.status === 'Fixed' ? trip.date : '', verifiedBy: f.status === 'Fixed' ? initials(settings.inspector.name) : '',
      note: f.note || '', afterPhoto: f.photoId ? await photoForReport(f.photoId) : null });
  }
  return {
    company: companyForReport(), inspector: inspectorForReport(),
    site: { ...s, municipalityName: s.town },
    visit: { ...v, date: trip.date },
    previous, items
  };
}
function logRows(includeTrip) {
  const rows = [['Item ID', 'Site', 'Municipality', 'Date found', 'Control', 'Location', 'Condition', 'Priority', 'Observations', 'Corrective action', 'Responsible', 'Due', 'Status', 'Date corrected', 'Verified by', 'Days open', 'Notes']];
  const entries = log.map(l => ({ ...l }));
  if (includeTrip) {
    for (const sid in trip.visits) {
      const v = trip.visits[sid]; const s = siteById(sid); if (!s) continue;
      for (const lid in v.follow) { const e = entries.find(x => x.id === lid); const f = v.follow[lid]; if (e && f.status) { e.status = f.status; if (f.status === 'Fixed') { e.corrected = trip.date; e.verifiedBy = initials(settings.inspector.name); } if (f.note) e.lastNote = f.note; } }
      v.items.filter(i => i.condition !== 'ok').forEach((it, k) => entries.push({ ...it, siteId: sid, ref: `${s.jobNo}-${trip.date.replace(/-/g, '').slice(2)}-${k + 1}`, found: trip.date, status: 'Open' }));
    }
  }
  const dayDiff = (a, b) => Math.max(0, Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5));
  entries.sort((a, b) => (b.found || '').localeCompare(a.found || '') || (a.ref || '').localeCompare(b.ref || ''));
  for (const e of entries) {
    const s = siteById(e.siteId) || { jobNo: '?', name: '(removed site)', pack: 'core' };
    rows.push([e.ref, siteLabel(s), P.pack(s.pack).short, R.fmtDate(e.found), e.control === 'other' ? e.otherName : P.control(e.control).name, e.location,
      P.condition(e.condition).label, (P.PRIORITIES.find(p => p.id === e.priority) || {}).label || '', e.description, e.action, e.responsible || '', R.fmtDate(e.due),
      e.status, R.fmtDate(e.corrected || ''), e.verifiedBy || '', dayDiff(e.found, e.corrected || trip.date), e.lastNote || e.note || '']);
  }
  return rows;
}
function inspectionRows(includeTrip) {
  const rows = [['Site', 'Municipality', 'Inspection date']];
  const all = [];
  for (const sid in history) for (const d of history[sid]) all.push([sid, d]);
  if (includeTrip) for (const sid in trip.visits) all.push([sid, trip.date]);
  all.sort((a, b) => b[1].localeCompare(a[1]));
  for (const [sid, d] of all) { const s = siteById(sid); if (s) rows.push([siteLabel(s), P.pack(s.pack).short, R.fmtDate(d)]); }
  return rows;
}

function waterRows(includeTrip) {
  const rows = [['Site', 'Date', 'Time', 'Sample point', 'Turbidity (NTU)', 'pH', 'TSS (mg/L)', 'Result', 'Notes']];
  const all = waterLog.map(x => ({ ...x }));
  if (includeTrip) for (const sid in trip.visits) (trip.visits[sid].water || []).forEach(x => all.push({ ...x, siteId: sid, date: trip.date }));
  all.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  for (const x of all) { const s = siteById(x.siteId); if (!s) continue; rows.push([siteLabel(s), R.fmtDate(x.date), x.time || '', x.point || '', x.ntu || '', x.ph || '', x.tss || '', (x.flags || []).length ? 'Exceeds: ' + x.flags.join('; ') : 'OK', x.note || '']); }
  return rows;
}

/* ---------- finish ---------- */
let selected = new Set(), built = null, buildToken = 0;
function openFinish() {
  const visited = Object.keys(trip.visits).filter(id => siteById(id));
  selected = new Set(visited);
  const box = $('finishSites'); box.innerHTML = '';
  if (!visited.length) box.append(el('p', { class: 'muted' }, 'No sites visited yet on this trip.'));
  for (const id of visited) {
    const s = siteById(id), v = trip.visits[id];
    const l = el('label', { class: 'check' });
    const cb = el('input', { type: 'checkbox' }); cb.checked = true;
    cb.onchange = () => { cb.checked ? selected.add(id) : selected.delete(id); prepare(); };
    l.append(cb, el('span', { class: 'jobno' }, s.jobNo), el('span', { class: 'name' }, s.name));
    const miss = visitMissing(s, v).length + siteMissing(s).length;
    l.append(el('span', { class: 'pill ' + (miss ? 'warn' : '') }, miss ? `${miss} to fill` : `${v.items.length} item${v.items.length === 1 ? "" : "s"}`));
    box.append(l);
  }
  const mb = $('finishMissing'); mb.innerHTML = '';
  const incomplete = visited.filter(id => visitMissing(siteById(id), trip.visits[id]).length || siteMissing(siteById(id)).length);
  if (incomplete.length) mb.append(el('div', { class: 'missing' }, `Incomplete: ${incomplete.map(id => siteById(id).jobNo).join(', ')}. You can still send, but the report will have blanks. Tap a site on the main screen to see what's missing.`));
  $('fTo').value = settings.to || '';
  $('sendStatus').hidden = true;
  show('finish'); prepare();
}
$('finishBack').onclick = () => renderHome();
async function prepare() {
  const token = ++buildToken;
  const btns = ['sendEmail', 'shareFiles', 'downloadZip'].map($);
  btns.forEach(b => b.disabled = true);
  if (!selected.size) { built = null; $('fileList').innerHTML = ''; $('buildNote').textContent = 'Tick at least one site.'; return; }
  $('buildNote').textContent = 'Building reports…'; $('fileList').innerHTML = '';
  try {
    const files = [];
    const ids = [...selected].sort((a, b) => siteById(a).jobNo.localeCompare(siteById(b).jobNo));
    for (const id of ids) {
      const s = siteById(id);
      const rep = await reportFor(s), fmt = settings.reportFormat || 'both', base = `${s.jobNo}_ESC_Inspection_${trip.date}`;
      if (fmt !== 'docx') {
        const pdf = R.buildPdf(window.jspdf.jsPDF, rep);
        if (token !== buildToken) return;
        files.push({ name: base + '.pdf', mime: 'application/pdf', bytes: pdf });
      }
      if (fmt !== 'pdf') {
        const bytes = await R.buildReport(JSZip, rep);
        if (token !== buildToken) return;
        files.push({ name: base + '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes });
      }
    }
    const xlsx = await R.buildXlsx(JSZip, [
      { name: 'Deficiency log', rows: logRows(true), widths: [16, 30, 12, 12, 22, 24, 18, 18, 50, 40, 20, 12, 14, 14, 10, 9, 30] },
      { name: 'Inspections', rows: inspectionRows(true), widths: [36, 14, 16] },
      ...(waterRows(true).length > 1 ? [{ name: 'Water quality', rows: waterRows(true), widths: [36, 12, 10, 24, 12, 8, 10, 40, 30] }] : [])
    ], settings.company.reportColor);
    if (token !== buildToken) return;
    files.push({ name: `ESC_Deficiency_Log_${trip.date}.xlsx`, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: xlsx });
    built = { files, total: files.reduce((n, f) => n + f.bytes.length, 0) };
    renderFiles();
  } catch (e) { console.error(e); $('buildNote').textContent = 'Building the reports failed: ' + e.message; }
}
function fileObjects() { return built.files.map(f => new File([f.bytes], f.name, { type: f.mime })); }
function canShareFiles() { if (NATIVE) return true; try { return !!(navigator.canShare && navigator.canShare({ files: fileObjects() })); } catch { return false; } }
function renderFiles() {
  $('fileList').innerHTML = '';
  for (const f of built.files) { const li = el('li'); li.append(el('span', {}, f.name), el('span', { class: 'muted' }, fmtBytes(f.bytes.length))); $('fileList').append(li); }
  const share = canShareFiles(), script = !!scriptURL();
  $('buildNote').textContent = `${built.files.length} files, ${fmtBytes(built.total)} total.` + (built.total > 20 * 1048576 ? ' That may be too big for one email; send fewer sites at a time.' : '');
  $('sendEmail').textContent = script ? 'Send email' : (share ? 'Email reports' : 'Download and open email');
  $('shareFiles').hidden = !(script && share);
  ['sendEmail', 'shareFiles', 'downloadZip'].forEach(id => $(id).disabled = false);
}
function status(kind, msg) { const s = $('sendStatus'); s.className = 'status ' + kind; s.textContent = msg; s.hidden = false; }
function mailText() {
  const date = R.fmtDate(trip.date);
  const lines = [...selected].map(siteById).sort((a, b) => a.jobNo.localeCompare(b.jobNo)).map(s => {
    const v = trip.visits[s.id]; const d = v.items.filter(i => i.condition !== 'ok').length;
    return `- ${siteLabel(s)}: ${v.closing || 'summary not set'} (${v.items.length} control${v.items.length === 1 ? '' : 's'}, ${d} deficienc${d === 1 ? 'y' : 'ies'})`;
  });
  const n = selected.size, fmt = settings.reportFormat || 'both', kind = fmt === 'pdf' ? 'PDF' : fmt === 'docx' ? 'Word' : 'PDF and Word';
  const sig = [settings.inspector.name + ([settings.inspector.title, settings.inspector.credentials].filter(Boolean).length ? ', ' + [settings.inspector.title, settings.inspector.credentials].filter(Boolean).join(', ') : ''), settings.company.name, settings.company.phone].filter(Boolean).join('\n');
  return { subject: `ESC inspection report${n > 1 ? 's' : ''}: ${date}`, body: `Hello,\n\nPlease find attached the erosion and sediment control inspection report${n > 1 ? 's' : ''} for ${date}.\n\n${lines.join('\n')}\n\nAttached: ${n} inspection report${n > 1 ? 's' : ''} (${kind}) and the deficiency log (Excel).\n\nRegards,\n${sig}` };
}
function readTo() {
  const to = $('fTo').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.split(/[,;]\s*/)[0] || '')) { status('err', 'Enter the email address to send to.'); $('fTo').focus(); return null; }
  settings.to = to; saveSettings(); return to;
}
async function shareToMail(to) {
  const { subject, body } = mailText();
  if (navigator.clipboard && to) navigator.clipboard.writeText(to).catch(() => {});
  try { if (NATIVE) await nativeShare(built.files, subject, body); else await navigator.share({ files: fileObjects(), title: subject, text: body }); status('ok', `Files handed to your mail app. Put ${to} in the To field if it isn't there (it's copied).`); }
  catch (e) { if (e.name !== 'AbortError' && !/cancel/i.test(e.message || '')) status('err', "The share menu didn't open: " + e.message + ' Use Download files instead.'); }
}
async function downloadZip() {
  const zip = new JSZip(); built.files.forEach(f => zip.file(f.name, f.bytes));
  downloadBlob(await zip.generateAsync({ type: 'blob' }), `ESC_Reports_${trip.date}.zip`);
}
$('sendEmail').onclick = async () => {
  if (!built) return; const to = readTo(); if (!to) return;
  const url = scriptURL();
  if (url) {
    const { subject, body } = mailText();
    busy(true, 'Sending email…'); $('sendEmail').disabled = true;
    try {
      const siteFolders = {}; built.files.forEach(f => { const s = settings.sites.find(x => f.name.startsWith(x.jobNo + '_')); if (s) siteFolders[f.name] = siteLabel(s); });
      const payload = { to, cc: settings.cc || '', subject, body, files: built.files.map(f => ({ name: f.name, mime: f.mime, b64: bytesToB64(f.bytes) })),
        options: { pdf: false, drive: !!settings.driveFiling, siteFolders } };
      const r = await fetch(url, { method: 'POST', body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'The email service did not confirm.');
      status('ok', `Sent to ${to}${settings.cc ? ' (cc ' + settings.cc + ')' : ''}.` + (j.notes && j.notes.length ? ' Note: ' + j.notes.join(' ') : '') + (j.filed ? ` ${j.filed} file(s) filed in Drive.` : '') + " Close the trip below when you're done.");
    } catch (e) { console.error(e); status('err', "The email didn't send: " + e.message + (canShareFiles() ? ' Try Share to mail app.' : ' Try Download files.')); }
    finally { busy(false); $('sendEmail').disabled = false; }
    return;
  }
  if (canShareFiles()) return shareToMail(to);
  await downloadZip(); const { subject, body } = mailText();
  status('info', 'Files downloaded as a zip. Attach it to the email that just opened.');
  setTimeout(() => { location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; }, 600);
};
$('shareFiles').onclick = () => { if (!built) return; const to = readTo(); if (to) shareToMail(to); };
$('downloadZip').onclick = () => { if (built) downloadZip(); };

/* ---------- close trip: commit to the log ---------- */
async function commitTrip() {
  for (const sid in trip.visits) {
    const v = trip.visits[sid]; const s = siteById(sid); if (!s) continue;
    for (const lid in v.follow) {
      const e = log.find(x => x.id === lid); const f = v.follow[lid]; if (!e || !f.status) continue;
      e.status = f.status === 'Still open' ? 'Open' : f.status;
      (e.history = e.history || []).push({ date: trip.date, status: f.status, note: f.note, photoId: f.photoId });
      if (f.status === 'Fixed') { e.corrected = trip.date; e.verifiedBy = initials(settings.inspector.name); }
      if (f.note) e.lastNote = f.note;
    }
    v.items.filter(i => i.condition !== 'ok').forEach((it, k) => {
      log.push({ ...it, siteId: sid, ref: `${s.jobNo}-${trip.date.replace(/-/g, '').slice(2)}-${k + 1}`, found: trip.date, status: 'Open', history: [] });
    });
    (v.water || []).forEach(x => waterLog.push({ ...x, siteId: sid, date: trip.date }));
    if (v.items.length) lastControls[sid] = v.items.map(i => ({ control: i.control, otherName: i.otherName || '', location: i.location }));
    (history[sid] = history[sid] || []).push(trip.date);
    history[sid] = [...new Set(history[sid])].sort();
  }
  // drop photos that nothing points at any more (working controls' photos are only needed for the sent report)
  const keep = new Set();
  log.forEach(l => { (l.photoIds || []).forEach(p => keep.add(p)); (l.history || []).forEach(h => h.photoId && keep.add(h.photoId)); });
  const all = await DB.allPhotos();
  for (const p of all) if (!keep.has(p.id)) await safe(DB.delPhoto(p.id));
  urlCache.forEach(u => URL.revokeObjectURL(u)); urlCache.clear();
  trip = null;
  await saveLog(); await saveHistory(); await saveWater(); await saveLast(); await safe(DB.del('trip'));
}
$('closeTrip').onclick = async () => {
  const n = Object.keys(trip.visits).length;
  if (!confirm(`Close this trip? ${n} site visit${n === 1 ? '' : 's'} will be saved to the log, and photos of working controls are cleared from the phone. Make sure the reports were sent first.`)) return;
  busy(true, 'Saving to the log…'); await commitTrip(); busy(false); toast('Trip closed. Deficiencies saved to the log.'); openStart();
};

/* ---------- boot ---------- */



const FORMATS = [{ id: 'pdf', label: 'PDF' }, { id: 'docx', label: 'Word' }, { id: 'both', label: 'PDF and Word' }];
function renderFormat() { chipRow($('sFormat'), FORMATS, x => (settings.reportFormat || 'both') === x, x => { settings.reportFormat = x; renderFormat(); }); }


/* ---------- inspector signature ---------- */
const sigPad = (() => {
  const c = $('sSig'), ctx = c.getContext('2d'); let drawing = false, dirty = false, last = null;
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#14213D';
  c.addEventListener('pointerdown', e => { drawing = true; last = pos(e); c.setPointerCapture(e.pointerId); e.preventDefault(); });
  c.addEventListener('pointermove', e => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; dirty = true; e.preventDefault(); });
  const end = () => { if (!drawing) return; drawing = false; if (dirty) save(); };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  function save() {
    // crop to the ink so the signature sits neatly in the report box
    const d = ctx.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return;
    const pad = 8, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(c, x0 - pad, y0 - pad, w, h, 0, 0, w, h);
    settings.inspector.signature = { b64: o.toDataURL('image/png').split(',')[1], w, h, ext: 'png' };
  }
  return {
    clear() { ctx.clearRect(0, 0, c.width, c.height); dirty = false; },
    show(sig) { this.clear(); if (!sig) return; const im = new Image(); im.onload = () => { const k = Math.min(c.width / im.width, c.height / im.height, 1); ctx.drawImage(im, (c.width - im.width * k) / 2, (c.height - im.height * k) / 2, im.width * k, im.height * k); }; im.src = 'data:image/png;base64,' + sig.b64; }
  };
})();
function renderSignature() { sigPad.show(settings.inspector.signature); }
$('sSigClear').onclick = () => { sigPad.clear(); delete settings.inspector.signature; };
function inspectorForReport() {
  const ins = { ...settings.inspector, company: settings.company.name };
  if (ins.signature && ins.signature.b64) ins.signature = { bytes: b64ToBytes(ins.signature.b64), w: ins.signature.w, h: ins.signature.h, ext: 'png' }; else delete ins.signature;
  return ins;
}

/* ---------- company logo and report colour ---------- */
const REPORT_COLORS = [{ id: '', label: 'Default' }, { id: '16706A', label: 'Teal' }, { id: '1F3550', label: 'Navy' }, { id: '2C5D8A', label: 'Blue' }, { id: '2E2B28', label: 'Charcoal' }, { id: 'A32020', label: 'Red' }, { id: 'B35C00', label: 'Orange' }];
function renderBrand() {
  const co = settings.company, lock = typeof Cloud !== 'undefined' && Cloud.company && !Cloud.isAdmin;
  $('sLogoImg').hidden = !co.logo; if (co.logo) $('sLogoImg').src = `data:image/${co.logo.ext === 'png' ? 'png' : 'jpeg'};base64,${co.logo.b64}`;
  $('sLogoDel').hidden = !co.logo || lock; $('sLogoAdd').hidden = !!lock; $('sLogoAdd').textContent = co.logo ? 'Change logo' : 'Add logo';
  chipRow($('sColor'), REPORT_COLORS.map(c => ({ id: c.id, label: c.label })), x => (co.reportColor || '') === x, x => { if (lock) return; collectSetup(); settings.company.reportColor = x; renderBrand(); });
  [...$('sColor').children].forEach((b, i) => { const c = REPORT_COLORS[i].id || '4F8A12'; b.style.borderLeft = `14px solid #${c}`; if (b.getAttribute('aria-pressed') === 'true') { b.style.background = '#' + c; b.style.borderColor = '#' + c; } b.disabled = !!lock; });
}
$('sLogoAdd').onclick = () => $('sLogoInput').click();
$('sLogoDel').onclick = () => { collectSetup(); delete settings.company.logo; renderBrand(); };
$('sLogoInput').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const img = await loadImgEl(f); const max = 600, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d'); const png = f.type === 'image/png';
    if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9);
    collectSetup(); settings.company.logo = { b64: url.split(',')[1], w: c.width, h: c.height, ext: png ? 'png' : 'jpg' };
    renderBrand(); toast('Logo added. Tap Save to keep it.');
  } catch (err) { toast('Could not read that image.'); }
};
function companyForReport() {
  const co = { ...settings.company };
  if (co.logo && co.logo.b64) co.logo = { bytes: b64ToBytes(co.logo.b64), w: co.logo.w, h: co.logo.h, ext: co.logo.ext };
  else delete co.logo;
  return co;
}

/* ---------- team and cloud sync screen ---------- */
let acctFrom = 'setup', acctEmail = '', invRole = 'inspector';
function renderCloudCard() {
  const card = $('cloudCard'); if (!card) return;
  card.hidden = !(typeof Cloud !== 'undefined' && Cloud.enabled);
  if (card.hidden) return;
  $('cloudStatus').textContent = Cloud.statusText();
  $('cloudOpen').textContent = !Cloud.user ? 'Sign in' : (Cloud.company ? 'Team and sync' : 'Set up your company');
  const pill = $('cloudPill'); pill.textContent = Cloud.company ? (Cloud.error ? 'Check' : 'On') : 'Off';
  pill.className = 'pill' + (Cloud.company && Cloud.error ? ' warn' : '');
  $('setupSavedNote').textContent = Cloud.company ? `Sites and the company details sync with ${Cloud.company.name}. Your name and email settings stay on this phone.` : 'This is saved on this phone. Use "Share setup" to copy it to a coworker\'s phone.';
}
function acctErr(msg) { const e = $('acctErr'); e.textContent = msg || ''; e.hidden = !msg; }
async function acctRun(btn, text, fn) {
  acctErr(''); const old = btn.textContent; btn.disabled = true; btn.textContent = text;
  try { await fn(); } catch (e) { console.error(e); acctErr(e.message || String(e)); }
  finally { btn.disabled = false; btn.textContent = old; }
}
function openAccount(from) { acctFrom = from || 'setup'; acctErr(''); renderAccount(); show('account'); }
async function renderAccount() {
  const u = Cloud.user, c = Cloud.company;
  $('acctSignedOut').hidden = !!u; $('acctNoCompany').hidden = !u || !!c; $('acctCompany').hidden = !c; $('acctDanger').hidden = !u;
  if (!u) { $('acctEmailStep').hidden = !!acctEmail; $('acctCodeStep').hidden = !acctEmail; return; }
  if (!c) {
    $('acctWho').textContent = `Signed in as ${u.email}.`;
    if (!$('acctCoName').value) $('acctCoName').value = settings.company.name || '';
    const box = $('acctInvites'); box.innerHTML = '';
    try {
      const invs = await Cloud.api.myInvites(u.email);
      if (invs.length) box.append(el('h3', {}, 'Invites for you'));
      for (const inv of invs) {
        const card = el('div', { class: 'card', style: 'margin-bottom:10px' });
        card.append(el('strong', {}, inv.company_name || 'A company'), el('p', { class: 'small muted', style: 'margin:4px 0 8px' }, `Join as ${inv.role}.`));
        const hasData = settings.sites.length || log.length;
        const b1 = el('button', { class: 'btn', type: 'button' }, hasData ? 'Join and use the company\'s data' : 'Join');
        b1.onclick = () => acctRun(b1, 'Joining…', async () => { await Cloud.acceptInvite(inv, 'replace'); toast('Joined ' + (inv.company_name || 'the company')); renderAccount(); });
        card.append(b1);
        if (hasData) {
          card.append(el('p', { class: 'hint' }, 'Replaces the sites and log on this phone with the company\'s. A copy of this phone\'s data is kept.'));
          const b2 = el('button', { class: 'btn ghost', type: 'button', style: 'margin-top:8px' }, 'Join and add this phone\'s sites and log');
          b2.onclick = () => acctRun(b2, 'Joining…', async () => { await Cloud.acceptInvite(inv, 'merge'); toast('Joined ' + (inv.company_name || 'the company')); renderAccount(); });
          card.append(b2);
        }
        box.append(card);
      }
    } catch (e) { acctErr(e.message); }
    return;
  }
  $('acctCoTitle').textContent = c.name;
  $('acctRole').textContent = `You're ${c.role === 'owner' ? 'the owner' : 'an ' + c.role} · ${u.email}`;
  $('acctSyncStatus').textContent = Cloud.statusText();
  $('acctLeave').hidden = c.role === 'owner';
  $('acctAdmin').hidden = !Cloud.isAdmin;
  chipRow($('acctInvRole'), [{ id: 'inspector', label: 'Inspector' }, { id: 'admin', label: 'Admin (can invite)' }], x => x === invRole, x => { invRole = x; renderAccount(); });
  const mbox = $('acctMembers'); mbox.innerHTML = '';
  try {
    const mem = await Cloud.api.members(c.id);
    $('acctCount').textContent = `${mem.length} member${mem.length === 1 ? '' : 's'}`;
    for (const m of mem) {
      const row = el('div', { class: 'card', style: 'margin-bottom:8px;padding:10px 12px' });
      const me = m.user_id === u.userId;
      row.append(el('strong', {}, (m.name || m.email || 'Member') + (me ? ' (you)' : '')), el('div', { class: 'small muted' }, `${m.email || ''} · ${m.role}`));
      if (Cloud.isAdmin && !me && m.role !== 'owner') {
        const acts = el('div', { class: 'row', style: 'margin-top:8px;gap:8px' });
        const r = el('button', { class: 'btn ghost inline', type: 'button' }, m.role === 'admin' ? 'Make inspector' : 'Make admin');
        r.onclick = () => acctRun(r, 'Saving…', async () => { await Cloud.api.setRole(c.id, m.user_id, m.role === 'admin' ? 'inspector' : 'admin'); renderAccount(); });
        const x = el('button', { class: 'btn danger inline', type: 'button' }, 'Remove');
        x.onclick = () => { if (confirm(`Remove ${m.name || m.email} from ${c.name}?`)) acctRun(x, 'Removing…', async () => { await Cloud.api.removeMember(c.id, m.user_id); renderAccount(); }); };
        acts.append(r, x); row.append(acts);
        if (c.role === 'owner') {
          const t = el('button', { class: 'btn ghost inline', type: 'button', style: 'margin-top:8px' }, 'Make owner');
          t.onclick = () => { if (confirm(`Make ${m.name || m.email} the owner? You become an admin.`)) acctRun(t, 'Saving…', async () => { await Cloud.api.transferOwner(c.id, m.user_id); await Cloud.sync(); renderAccount(); }); };
          row.append(t);
        }
      }
      mbox.append(row);
    }
    const pbox = $('acctPending'); pbox.innerHTML = '';
    if (Cloud.isAdmin) {
      const invs = await Cloud.api.invites(c.id);
      if (invs.length) pbox.append(el('p', { class: 'small muted', style: 'margin:14px 0 6px' }, 'Invited, not joined yet:'));
      for (const inv of invs) {
        const row = el('div', { class: 'row', style: 'align-items:center;gap:8px;margin-bottom:6px' });
        row.append(el('span', { class: 'small', style: 'flex:1' }, `${inv.email} (${inv.role})`));
        const send = el('button', { class: 'btn ghost inline', type: 'button' }, 'Send again'); send.onclick = () => sendInviteEmail(inv.email);
        const x = el('button', { class: 'btn danger inline', type: 'button' }, 'Cancel');
        x.onclick = () => acctRun(x, '…', async () => { await Cloud.api.cancelInvite(inv.id); renderAccount(); });
        row.append(send, x); pbox.append(row);
      }
    }
  } catch (e) { acctErr(e.message); }
}
const APP_LINK = 'https://ibrahim1249-sys.github.io/ESC-Filler/v2/';
function sendInviteEmail(email) {
  const c = Cloud.company;
  const body = `Hi,\n\nI've added you to ${c.name} on ESC Filler, the app we use for erosion and sediment control inspections.\n\n1. Open ${APP_LINK} on your phone (or install ESC Filler from the app store).\n2. Go to Setup > Team and cloud sync and sign in with this email address: ${email}\n3. Tap Join.\n\nYou'll then see our sites and open deficiencies.\n\n${settings.inspector.name || ''}`;
  location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Join ' + c.name + ' on ESC Filler')}&body=${encodeURIComponent(body)}`;
}
function wireAccount() {
  if (!$('acctBack')) return;
  $('cloudOpen').onclick = () => { collectSetup(); openAccount('setup'); };
  $('acctBack').onclick = () => openSetup(setupFrom);
  $('acctSend').onclick = () => { const em = $('acctEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return acctErr('Enter a valid email address.');
    acctRun($('acctSend'), 'Sending…', async () => { await Cloud.sendCode(em); acctEmail = em; $('acctCodeSent').textContent = `We emailed a code to ${em}. It can take a minute; check junk mail too.`; $('acctCode').value = ''; renderAccount(); setTimeout(() => $('acctCode').focus(), 50); }); };
  $('acctVerify').onclick = () => { const code = $('acctCode').value.replace(/\s/g, '');
    if (!/^\d{4,10}$/.test(code)) return acctErr('Enter the number from the email.');
    acctRun($('acctVerify'), 'Signing in…', async () => { await Cloud.verifyCode(acctEmail, code); acctEmail = ''; renderAccount(); renderCloudCard(); }); };
  $('acctRestart').onclick = () => { acctEmail = ''; renderAccount(); };
  $('acctPwGo').onclick = () => { const em = $('acctEmail').value.trim(), pw = $('acctPw').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || !pw) return acctErr('Enter your email and password.');
    acctRun($('acctPwGo'), 'Signing in…', async () => { await Cloud.signInPassword(em, pw); $('acctPw').value = ''; renderAccount(); renderCloudCard(); }); };
  $('acctCreate').onclick = () => { const n = $('acctCoName').value.trim(); if (!n) return acctErr('Enter the company name.');
    acctRun($('acctCreate'), 'Creating…', async () => { if (!settings.company.name) settings.company.name = n; await Cloud.createCompany(n); toast('Company created. Your data is syncing.'); renderAccount(); }); };
  $('acctRefresh').onclick = () => renderAccount();
  $('acctSyncNow').onclick = () => acctRun($('acctSyncNow'), 'Syncing…', async () => { const ok = await Cloud.sync({ quiet: false }); if (ok) toast('Synced'); renderAccount(); });
  $('acctInvite').onclick = () => { const em = $('acctInvEmail').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return acctErr('Enter their email address.');
    acctRun($('acctInvite'), 'Inviting…', async () => { await Cloud.api.invite(Cloud.company.id, Cloud.company.name, em, invRole); $('acctInvEmail').value = ''; toast('Invite saved. Now send them the email.'); sendInviteEmail(em); renderAccount(); }); };
  $('acctSignOut').onclick = () => { if (confirm('Sign out? Your data stays on this phone but stops syncing.')) acctRun($('acctSignOut'), 'Signing out…', async () => { await Cloud.sync(); await Cloud.signOut(); renderAccount(); }); };
  $('acctLeave').onclick = () => { if (confirm(`Leave ${Cloud.company.name}? You'll stop seeing its sites and log. What's on this phone stays.`)) acctRun($('acctLeave'), 'Leaving…', async () => { await Cloud.leaveCompany(); renderAccount(); }); };
  $('acctDelete').onclick = () => { if ($('acctDelConfirm').value.trim() !== 'DELETE') return acctErr('Type DELETE in the box to confirm.');
    acctRun($('acctDelete'), 'Deleting…', async () => { await Cloud.deleteAccount(); $('acctDelConfirm').value = ''; toast('Your account was deleted.'); renderAccount(); }); };
  Cloud.on(() => { renderCloudCard(); const vis = document.querySelector('[data-screen="account"]'); if (vis && !vis.hidden) $('acctSyncStatus').textContent = Cloud.statusText(); });
}
if (typeof Cloud !== 'undefined') wireAccount();

async function boot() {
  try {
    settings = await DB.get('settings'); trip = await DB.get('trip'); log = (await DB.get('log')) || []; history = (await DB.get('history')) || {}; waterLog = (await DB.get('waterLog')) || []; lastControls = (await DB.get('lastControls')) || {};
  } catch (e) { console.error(e); storageOk = false; }
  if (!settings) settings = { inspector: {}, company: {}, to: '', scriptUrl: DEFAULT_SCRIPT_URL, sites: [] };
  settings.inspector = settings.inspector || {}; settings.company = settings.company || {}; settings.sites = settings.sites || [];
  if (typeof Cloud !== 'undefined') Cloud.start();
  if (!settings.inspector.name || !settings.sites.length) return openSetup('start');
  if (trip) {
    if (trip.date !== todayISO()) toast(`This trip is from ${niceDate(trip.date)}. Finish and close it to start a new one.`, 5000);
    renderHome();
  } else openStart();
}
boot();
