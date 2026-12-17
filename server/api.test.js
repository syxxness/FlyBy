// =============================================================================
// api.test: hosted storage integration with real SQLite and isolated sessions
// =============================================================================
// O QUE FAZ
//   Exercises setup, ownership, server policy, conflicts, persistence and password changes.
// -----------------------------------------------------------------------------

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { Readable } from 'node:stream';
import { expect, it } from 'vitest';
import { createApi } from './api.mjs';

it('protects private saves, session identity and instance settings across restarts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'flyby-'));
  let api = createApi(dir);
  const client = () => {
    const headers = { 'x-flyby': '1' };
    return async (path, method = 'GET', body = {}, status = 200) => {
      const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method, headers });
      let result;
      const res = {
        statusCode: 200,
        setHeader(k, v) {
          if (k === 'Set-Cookie') headers.cookie = v.split(';')[0];
        },
        end(data) { result = JSON.parse(data); },
      };
      await api.handle(req, res, path);
      expect(res.statusCode, path + ' ' + result?.error).toBe(status);
      if (result.user) headers['x-flyby-user'] = String(result.user.id);
      return result;
    };
  };
  try {
    const owner = client();
    const player = client();
    const credentials = { name: 'dm', password: 'local test password' };
    expect((await owner('session')).setup).toBe(true);
    await owner('setup', 'POST', credentials, 403);
    const code = readFileSync(join(dir, 'setup-token'), 'utf8');
    await owner('setup', 'POST', { ...credentials, code });
    expect((await owner('session')).user.owner).toBe(1);
    const invite = await owner('admin/invite', 'POST', {});
    const member = { ...credentials, ...invite, name: 'player' };
    await player('join', 'POST', member);
    const { user } = await player('session');
    expect(user.owner).toBe(0);
    await client()('join', 'POST', { ...member, name: 'extra' }, 403);
    await player('admin/invite', 'POST', {}, 403);
    await player('admin/source', 'PUT', { kind: 'srd' }, 403);
    await owner('admin/source', 'PUT', { base: 'http://invalid' }, 400);
    await owner('admin/source', 'PUT', { base: 'https://example.org/data/' });
    expect((await player('session')).source.base).toBe('https://example.org/data/');
    const key = 'characters/test';
    const data = { id: 'test', meta: { name: 'Rin' }, classes: [] };
    const play = { characterId: 'test', events: [], cursor: 0 };
    const first = await owner(key, 'PUT', { data, play, revision: null });
    await player(key, 'GET', {}, 404);
    await player(key + '/play', 'GET', {}, 404);
    await player(key, 'DELETE', first, 409);
    expect(await player('characters')).toEqual([]);
    await player(key, 'PUT', { data: { ...data, meta: { name: 'Another' } }, revision: null });
    await owner(key, 'PUT', { data, ...first });
    await owner(key, 'PUT', { data, ...first }, 409);
    const revision = (await owner(key + '/play')).revision;
    await owner(key + '/play', 'PUT', { data: { ...play, cursor: 1 }, revision });
    await owner(key + '/play', 'PUT', { data: play, revision }, 409);
    api.close();
    api = createApi(dir);
    expect((await owner(key)).data).toEqual(data);
    expect((await owner(key + '/play')).data.cursor).toBe(1);
    expect((await owner('backup'))[0].play.cursor).toBe(1);
    expect((await player('snapshots'))).toEqual([]);
    const [{ seq }] = await owner('snapshots');
    await player('restore', 'POST', { seq }, 404);
    const copy = await owner('restore', 'POST', { seq });
    const restored = await owner('characters/' + copy.id + '/play');
    expect(restored.data).toEqual({ ...play, characterId: copy.id });
    expect((await owner(key + '/play')).data.cursor).toBe(1);
    await owner('admin/access', 'POST', { id: user.id, enabled: false });
    await player('characters', 'GET', {}, 401);
    await player('login', 'POST', member, 401);
    await owner('logout', 'POST');
    await owner('characters', 'GET', {}, 401);
    await owner('login', 'POST', credentials);
    await owner('session');
    const current = (await owner(key)).revision;
    await owner(key, 'DELETE', { revision: current, playRevision: revision }, 409);
    await owner(key, 'DELETE', { revision: current, playRevision: (await owner(key + '/play')).revision });
    expect(await owner('snapshots')).toEqual([]);
    await owner(key + '/play', 'GET', {}, 404);

    const second = client();
    await second('login', 'POST', credentials);
    await second('session');
    await owner('password', 'POST', { password: 'too short' }, 400);
    const changed = { ...credentials, password: 'a different test password' };
    await owner('password', 'POST', { password: changed.password });
    await owner('characters');
    await second('characters', 'GET', {}, 401);
    await client()('login', 'POST', credentials, 401);
    const third = client();
    await third('login', 'POST', changed);
    expect((await third('session')).user.owner).toBe(1);
    await owner('admin/access', 'POST', { id: user.id, enabled: true });
    await player('login', 'POST', member);
    await player('session');
    await player('password', 'POST', { password: 'the player password' });
    await client()('login', 'POST', changed);
    await client()('login', 'POST', member, 401);
    await client()('login', 'POST', { ...member, password: 'the player password' });
    await owner('logout', 'POST');
    await owner('password', 'POST', { password: 'signed out attempt' }, 401);
  } finally {
    api.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);
