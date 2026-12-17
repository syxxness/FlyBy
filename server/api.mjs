// =============================================================================
// api: hosted accounts, sessions and private character storage
// =============================================================================
// O QUE FAZ
//   The JSON API behind /api in hosted mode. SQLite holds users, sessions, invites,
//   the instance source and each account's sheets, play history and snapshots.
//
// FUNÇÕES
//   token(), digest(value): random secrets and their stored SHA-256.
//   requireThat(ok, status, message): throw an HTTP error unless ok.
//   checkPassword(password): the 12 to 256 character rule.
//   hashPassword(password, salt): scrypt with the instance parameters.
//   parseUrl(value), bodyOf(req): validated source address and JSON body.
//   createApi(directory, secure): open the database and return { handle, close }.
//
// DECISÕES E ARMADILHAS
//   - Scrypt is memory-hard (about 128 MB a call): every route that hashes (setup,
//     join, login, password) goes through throttle(), one at a time and at most 30
//     a minute.
//   - POST password changes the caller's own account only, without the old password
//     (no email to recover with). It sets a new salt and deletes the account's other
//     sessions; the device making the change stays signed in.
// -----------------------------------------------------------------------------

import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'

const token = () => randomBytes(32).toString('hex')
const digest = value => createHash('sha256').update(value).digest('hex')
const derive = promisify(scrypt)
const day = 86400000

function requireThat(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

function checkPassword(password) {
  requireThat(typeof password === 'string' && password.length >= 12 && password.length <= 256, 400, 'Use a password of 12–256 characters.')
}

const hashPassword = (password, salt) => derive(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 })

function parseUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) return url.href
  } catch { /* reject below */ }
  requireThat(false, 400, 'Use a public HTTPS data address without credentials.')
}

async function bodyOf(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    requireThat(size <= 16 * 1024 * 1024, 413, 'Upload exceeds 16 MiB.')
    chunks.push(chunk)
  }
  try {
    const obj = JSON.parse(Buffer.concat(chunks).toString())
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj
  } catch { /* reject below */ }
  requireThat(false, 400, 'Invalid JSON.')
}

export function createApi(directory, secure = true) {
  const db = new DatabaseSync(directory + '/flyby.sqlite')
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE, salt TEXT, hash BLOB,
      owner INTEGER NOT NULL, enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE UNIQUE INDEX IF NOT EXISTS singleton ON users(owner) WHERE owner=1;
    CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, user INTEGER REFERENCES users, expires INTEGER);
    CREATE TABLE IF NOT EXISTS invites (key TEXT PRIMARY KEY, expires INTEGER);
    CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS sheets (
      user INTEGER REFERENCES users, id TEXT, sheet TEXT NOT NULL, revision TEXT NOT NULL,
      play TEXT, playRevision TEXT, updated INTEGER, PRIMARY KEY(user,id)
    );
    CREATE TABLE IF NOT EXISTS snapshots (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, user INTEGER, id TEXT, saved INTEGER,
      sheet TEXT, play TEXT, FOREIGN KEY(user,id) REFERENCES sheets(user,id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS by_character ON snapshots(user,id,seq);
    -- Capture the previous state on the first edit in a 15 minute window.
    CREATE TRIGGER IF NOT EXISTS checkpoint BEFORE UPDATE ON sheets
    WHEN NOT EXISTS (SELECT 1 FROM snapshots WHERE user=OLD.user AND id=OLD.id
                     AND saved > unixepoch() - 900)
    BEGIN
      INSERT INTO snapshots(user,id,saved,sheet,play)
        VALUES(OLD.user,OLD.id,unixepoch(),OLD.sheet,OLD.play);
      DELETE FROM snapshots WHERE seq IN (SELECT seq FROM snapshots
        WHERE user=OLD.user AND id=OLD.id ORDER BY seq DESC LIMIT -1 OFFSET 10);
    END;
  `)
  const query = sql => db.prepare(sql)
  const setup = directory + '/setup-token'
  const needsOwner = () => !query('SELECT 1 FROM users WHERE owner=1').get()
  if (needsOwner() && !existsSync(setup)) writeFileSync(setup, token() + '\n', { mode: 0o600 })
  const source = () => {
    const base = query("SELECT value FROM settings WHERE name='source'").get()?.value
    return base ? { kind: 'url', base } : { kind: 'srd' }
  }
  const cookie = secure ? '__Host-flyby' : 'flyby-local'
  let windowStart = 0
  let attempts = 0
  let busy = false
  const throttle = () => {
    if (Date.now() - windowStart > 60000) { attempts = 0; windowStart = Date.now() }
    requireThat(!busy && ++attempts <= 30, 429, 'Too many attempts. Please try again shortly.')
  }

  async function route(req, res, path) {
    const method = req.method
    requireThat(req.headers['x-flyby'] === '1', 403, 'Use the FlyBy app.')
    const key = digest(req.headers.cookie?.split(/; */).find(c => c.startsWith(cookie + '='))?.slice(cookie.length + 1) || '')
    const authenticated = () => query(`SELECT id,name,owner FROM sessions JOIN users ON users.id=sessions.user
      WHERE key=? AND expires>? AND enabled=1`).get(key, Date.now())
    const user = authenticated()
    const setCookie = (value, age) => res.setHeader('Set-Cookie',
      cookie + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age + (secure ? '; Secure' : ''))
    if (method === 'GET' && path === 'session') return { setup: needsOwner(), user, source: user && source() }

    if (method === 'POST' && ['setup', 'join', 'login'].includes(path)) {
      const { name, password, code } = await bodyOf(req)
      throttle()
      requireThat(typeof name === 'string' && /^[a-zA-Z0-9_.-]{2,40}$/.test(name), 400, 'Use 2–40 letters, digits, dots, underscores or hyphens.')
      checkPassword(password)
      busy = true
      try {
        const row = query('SELECT * FROM users WHERE name=?').get(name)
        const salt = row?.salt ?? token()
        const hash = await hashPassword(password, salt)
        let id = row?.id
        if (path === 'login') {
          requireThat(row?.enabled && timingSafeEqual(hash, row.hash), 401, 'Invalid username or password.')
        } else {
          const owner = path === 'setup'
          const secret = typeof code === 'string' ? code.trim() : ''
          const valid = owner ? needsOwner() && secret === readFileSync(setup, 'utf8').trim()
            : query('SELECT 1 FROM invites WHERE key=? AND expires>?').get(digest(secret), Date.now())
          requireThat(valid, 403, 'Invalid or expired code.')
          requireThat(!row, 409, 'Username already in use.')
          id = query('INSERT INTO users(name,salt,hash,owner) VALUES (?,?,?,?)').run(name, salt, hash, Number(owner)).lastInsertRowid
          if (owner) rmSync(setup, { force: true })
          else query('DELETE FROM invites WHERE key=?').run(digest(secret))
        }
        const session = token()
        query('DELETE FROM sessions WHERE expires<=? OR key=?').run(Date.now(), key)
        query('INSERT INTO sessions VALUES (?,?,?)').run(digest(session), id, Date.now() + 7 * day)
        setCookie(session, 7 * day / 1000)
        return {}
      } finally { busy = false }
    }

    requireThat(user && req.headers['x-flyby-user'] === String(user.id), 401, 'Session changed or expired. Reload and sign in again.')
    const uid = user.id
    const body = method === 'GET' ? {} : await bodyOf(req)
    requireThat(method === 'GET' || authenticated()?.id === uid, 401, 'Your session ended.')
    if (method === 'POST' && path === 'logout') {
      query('DELETE FROM sessions WHERE key=?').run(key)
      setCookie('', 0)
      return {}
    }
    if (method === 'POST' && path === 'password') {
      throttle()
      checkPassword(body.password)
      busy = true
      try {
        const salt = token()
        const hash = await hashPassword(body.password, salt)
        query('UPDATE users SET salt=?, hash=? WHERE id=?').run(salt, hash, uid)
        query('DELETE FROM sessions WHERE user=? AND key<>?').run(uid, key)
        return {}
      } finally { busy = false }
    }
    if (path.startsWith('admin/')) {
      requireThat(user.owner, 403, 'Owner access required.')
      if (path === 'admin/invite' && method === 'POST') {
        const code = token()
        query('DELETE FROM invites WHERE expires<=?').run(Date.now())
        query('INSERT INTO invites VALUES (?,?)').run(digest(code), Date.now() + day)
        return { code }
      }
      if (path === 'admin/users' && method === 'GET') return query('SELECT id,name,enabled FROM users WHERE owner=0').all()
      if (path === 'admin/access' && method === 'POST') {
        requireThat(Number.isInteger(body.id) && typeof body.enabled === 'boolean' && body.id !== uid, 400, 'Invalid player.')
        query('UPDATE users SET enabled=? WHERE id=? AND owner=0').run(Number(body.enabled), body.id)
        query('DELETE FROM sessions WHERE user=?').run(body.id)
        return {}
      }
      if (path === 'admin/source' && method === 'PUT') {
        const base = body.kind === 'srd' ? '' : parseUrl(body.base)
        query("INSERT OR REPLACE INTO settings VALUES ('source',?)").run(base)
        return source()
      }
    }

    if (method === 'GET' && path === 'backup') {
      return query('SELECT sheet,play FROM sheets WHERE user=?').all(uid)
        .map(r => ({ data: JSON.parse(r.sheet), play: JSON.parse(r.play) }))
    }
    if (method === 'GET' && path === 'snapshots') {
      return query(`SELECT seq,saved,json_extract(sheet,'$.meta.name') AS name
        FROM snapshots WHERE user=? ORDER BY seq DESC`).all(uid)
    }
    if (method === 'POST' && path === 'restore') {
      requireThat(Number.isSafeInteger(body.seq), 400, 'Select a saved version.')
      const snapshot = query('SELECT sheet,play FROM snapshots WHERE user=? AND seq=?').get(uid, body.seq)
      requireThat(snapshot, 404, 'Version unavailable.')
      const sheet = JSON.parse(snapshot.sheet)
      const play = JSON.parse(snapshot.play)
      sheet.id = randomUUID()
      sheet.meta.name += ' (restored)'
      sheet.meta.updatedAt = new Date().toISOString()
      if (play) play.characterId = sheet.id
      query('INSERT INTO sheets(user,id,sheet,revision,updated,play,playRevision) VALUES (?,?,?,?,?,?,?)')
        .run(uid, sheet.id, JSON.stringify(sheet), token(), Date.now(), play ? JSON.stringify(play) : null, play ? token() : null)
      return { id: sheet.id }
    }
    if (method === 'GET' && path === 'characters') {
      return query('SELECT sheet,revision,playRevision FROM sheets WHERE user=? ORDER BY updated DESC').all(uid)
        .map(r => ({ data: JSON.parse(r.sheet), revision: r.revision, playRevision: r.playRevision }))
    }
    const match = /^characters\/([\w-]{1,128})(\/play)?$/.exec(path)
    requireThat(match, 404, 'Unknown route.')
    const [, id, play] = match
    const row = query('SELECT * FROM sheets WHERE user=? AND id=?').get(uid, id)
    const revision = (play ? row?.playRevision : row?.revision) ?? null
    if (method === 'GET') {
      requireThat(row, 404, 'Character not found.')
      return { data: JSON.parse(play ? row.play : row.sheet), revision }
    }
    requireThat(body.revision === revision, 409, 'Another device changed this save. Reload before editing again.')
    requireThat(!play || row, 404, 'Character not found.')
    if (method === 'DELETE') {
      requireThat(play || body.playRevision === row?.playRevision, 409, 'Play history changed. Reload before deleting.')
      if (play) query('UPDATE sheets SET play=NULL,playRevision=NULL WHERE user=? AND id=?').run(uid, id)
      else query('DELETE FROM sheets WHERE user=? AND id=?').run(uid, id)
      return {}
    }
    requireThat(method === 'PUT', 405, 'Unsupported method.')
    const data = body.data
    const next = token()
    if (play) {
      requireThat(data?.characterId === id && Array.isArray(data.events), 400, 'Invalid play history.')
      query('UPDATE sheets SET play=?,playRevision=? WHERE user=? AND id=?').run(JSON.stringify(data), next, uid, id)
    } else {
      requireThat(data?.id === id && typeof data.meta?.name === 'string' && Array.isArray(data.classes), 400, 'Invalid character.')
      const history = body.play
      requireThat(history == null || (!row && history.characterId === id && Array.isArray(history.events)), 400, 'Invalid play history.')
      query(`INSERT INTO sheets(user,id,sheet,revision,updated,play,playRevision) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(user,id) DO UPDATE SET sheet=excluded.sheet, revision=excluded.revision, updated=excluded.updated`)
        .run(uid, id, JSON.stringify(data), next, Date.now(), history ? JSON.stringify(history) : null, history ? token() : null)
    }
    return { revision: next }
  }

  return {
    close: () => db.close(),
    async handle(req, res, path) {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      try {
        res.end(JSON.stringify(await route(req, res, path)))
      } catch (e) {
        res.statusCode = e.status || 500
        if (!e.status) console.error(e.message)
        res.end(JSON.stringify({ error: e.status ? e.message : 'Server error. Check the server logs.' }))
      }
    },
  }
}
