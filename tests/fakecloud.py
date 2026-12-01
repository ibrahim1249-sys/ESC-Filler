"""In-memory stand-in for the Supabase backend, with the same rules as cloud/schema.sql
(membership checks, private trips, last-write-wins, server sequence cursor).
Exposed to pages through Playwright's expose_binding; FAKE_JS adapts it to the app's api interface."""
import json, uuid, datetime, itertools

class Server:
    def __init__(self):
        self.users = {}      # email -> uid
        self.companies = {}  # id -> {name, profile}
        self.members = {}    # (cid, uid) -> {role, name, email, created}
        self.invites = {}    # id -> {...}
        self.records = {}    # (cid, kind, id) -> row
        self.photos = {}     # path -> bytes(b64)
        self.seq = itertools.count(1)
        self.sessions = {}   # page token -> uid
        self.calls = []

    def _uid(self, sess):
        uid = self.sessions.get(sess)
        if not uid: raise Exception('Not signed in')
        return uid
    def _email(self, uid): return next(e for e, u in self.users.items() if u == uid)
    def _member(self, cid, uid): return (cid, uid) in self.members
    def _admin(self, cid, uid): return self._member(cid, uid) and self.members[(cid, uid)]['role'] in ('owner', 'admin')

    def handle(self, sess, method, args):
        self.calls.append(method)
        f = getattr(self, 'm_' + method)
        return f(sess, *args)

    def m_session(self, sess):
        uid = self.sessions.get(sess)
        return {'userId': uid, 'email': self._email(uid)} if uid else None
    def m_sendCode(self, sess, email): return True
    def m_verifyCode(self, sess, email, code):
        if code != '123456': raise Exception('Token has expired or is invalid')
        uid = self.users.setdefault(email, str(uuid.uuid4()))
        self.sessions[sess] = uid
        return {'userId': uid, 'email': email}
    def m_signInPassword(self, sess, email, pw):
        if pw != 'review-pass': raise Exception('Invalid login credentials')
        uid = self.users.setdefault(email, str(uuid.uuid4())); self.sessions[sess] = uid
        return {'userId': uid, 'email': email}
    def m_signOut(self, sess): self.sessions.pop(sess, None)
    def m_myCompanies(self, sess, uid):
        me = self._uid(sess)
        return [{'id': c, 'role': m['role'], 'name': self.companies[c]['name'], 'profile': self.companies[c]['profile']} for (c, u), m in self.members.items() if u == me]
    def m_myInvites(self, sess, email):
        me = self._uid(sess); em = self._email(me)
        return [dict(i, id=k) for k, i in self.invites.items() if i['email'].lower() == em.lower() and not i.get('accepted')]
    def m_createCompany(self, sess, name, myName):
        me = self._uid(sess); cid = str(uuid.uuid4())
        self.companies[cid] = {'name': name, 'profile': {}}
        self.members[(cid, me)] = {'role': 'owner', 'name': myName, 'email': self._email(me), 'created': len(self.members)}
        return cid
    def m_acceptInvite(self, sess, iid, myName):
        me = self._uid(sess); inv = self.invites.get(iid)
        if not inv or inv.get('accepted'): raise Exception('This invite is no longer valid')
        if inv['email'].lower() != self._email(me).lower(): raise Exception('This invite was sent to a different email address')
        self.members.setdefault((inv['company_id'], me), {'role': inv['role'], 'name': myName, 'email': inv['email'], 'created': len(self.members)})
        inv['accepted'] = True
        return inv['company_id']
    def m_pull(self, sess, cid, since, limit):
        me = self._uid(sess)
        if not self._member(cid, me): return []
        rows = [r for (c, k, i), r in self.records.items() if c == cid and r['seq'] > since and (k != 'trip' or r['owner'] == me)]
        rows.sort(key=lambda r: r['seq'])
        return [{x: r[x] for x in ('kind', 'id', 'data', 'deleted', 'updated_at', 'updated_by', 'seq')} for r in rows[:limit]]
    def m_push(self, sess, cid, rows):
        me = self._uid(sess)
        if not self._member(cid, me): raise Exception('new row violates row-level security policy')
        for r in rows:
            k = (cid, r['kind'], r['id']); old = self.records.get(k)
            if old and old['kind'] == 'trip' and old['owner'] != me: raise Exception('rls')
            if old and r['updated_at'] < old['updated_at']: continue
            self.records[k] = {**r, 'owner': old['owner'] if old else me, 'updated_by': me, 'seq': next(self.seq)}
    def m_saveCompany(self, sess, cid, name, profile):
        if not self._admin(cid, self._uid(sess)): raise Exception('rls')
        self.companies[cid].update(name=name, profile=profile)
    def m_members(self, sess, cid):
        if not self._member(cid, self._uid(sess)): return []
        return sorted([{'user_id': u, **m} for (c, u), m in self.members.items() if c == cid], key=lambda m: m['created'])
    def m_invites(self, sess, cid):
        if not self._admin(cid, self._uid(sess)): return []
        return [dict(i, id=k) for k, i in self.invites.items() if i['company_id'] == cid and not i.get('accepted')]
    def m_invite(self, sess, cid, cname, email, role):
        if not self._admin(cid, self._uid(sess)): raise Exception('rls')
        self.invites[str(uuid.uuid4())] = {'company_id': cid, 'company_name': cname, 'email': email, 'role': role}
    def m_cancelInvite(self, sess, iid): self.invites.pop(iid, None)
    def m_setRole(self, sess, cid, uid, role):
        if not self._admin(cid, self._uid(sess)): raise Exception('rls')
        self.members[(cid, uid)]['role'] = role
    def m_setMyName(self, sess, cid, uid, name): self.members[(cid, uid)]['name'] = name
    def m_removeMember(self, sess, cid, uid):
        me = self._uid(sess)
        if not (self._admin(cid, me) or uid == me): raise Exception('rls')
        self.members.pop((cid, uid), None)
    def m_transferOwner(self, sess, cid, uid):
        me = self._uid(sess); self.members[(cid, uid)]['role'] = 'owner'; self.members[(cid, me)]['role'] = 'admin'
    def m_uploadPhoto(self, sess, cid, pid, b64):
        if not self._member(cid, self._uid(sess)): raise Exception('rls')
        self.photos.setdefault(f'{cid}/{pid}.jpg', b64)
    def m_downloadPhoto(self, sess, cid, pid):
        if not self._member(cid, self._uid(sess)): return None
        return self.photos.get(f'{cid}/{pid}.jpg')
    def m_deleteCompanyPhotos(self, sess, cid):
        for p in [p for p in self.photos if p.startswith(cid + '/')]: del self.photos[p]
    def m_deleteAccount(self, sess):
        me = self._uid(sess)
        for (c, u), m in list(self.members.items()):
            if u == me and m['role'] == 'owner':
                if any(cc == c and uu != me for (cc, uu) in self.members): raise Exception('You own a company with other members.')
                self.companies.pop(c, None)
                for k in [k for k in self.records if k[0] == c]: del self.records[k]
                for k in [k for k in self.members if k[0] == c]: del self.members[k]
        for k in [k for k in self.members if k[1] == me]: del self.members[k]
        self.users = {e: u for e, u in self.users.items() if u != me}
        self.sessions = {s: u for s, u in self.sessions.items() if u != me}

FAKE_JS = r"""
(() => {
  const sess = '%SESS%';
  const call = async (m, ...a) => { const r = JSON.parse(await window.fakeServer(sess, m, JSON.stringify(a))); if (r.error) throw new Error(r.error); return r.result; };
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const ub = s => { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const names = ['session','sendCode','verifyCode','signInPassword','signOut','myCompanies','myInvites','createCompany','acceptInvite','pull','push','saveCompany','members','invites','invite','cancelInvite','setRole','setMyName','removeMember','transferOwner','deleteCompanyPhotos','deleteAccount'];
  const api = {};
  for (const n of names) api[n] = (...a) => call(n, ...a);
  api.uploadPhoto = (cid, id, bytes) => call('uploadPhoto', cid, id, b64(bytes));
  api.downloadPhoto = async (cid, id) => { const s = await call('downloadPhoto', cid, id); return s ? ub(s) : null; };
  window.__ESC_FAKE_CLOUD = api;
})();
"""

def install(ctx, server, sess):
    def binding(source, s, method, args):
        try:
            return json.dumps({'result': server.handle(s, method, json.loads(args))})
        except Exception as e:
            return json.dumps({'error': str(e)})
    return binding
