// =============================================================================
// client: optional hosted transport
// =============================================================================
// O QUE FAZ
//   Serializes storage operations and stops after a failed save to avoid stale writes.
//
// FUNÇÕES
//   request(path, method, body): same-origin JSON with account binding.
//   startSession(), publishSource(source): load or change instance policy.
//   run(operation): queue writes and report failures.
//   storage: private, revision-checked sheet and play records.
// -----------------------------------------------------------------------------

export const hosted = import.meta.env.VITE_HOSTED === 'true';
export let session = null;
const revisions = new Map();
let queue = Promise.resolve();
let pending = 0;
let failed = false;

/** Each tab stays bound to the account that loaded its data. */
export async function request(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-FlyBy': '1', 'X-FlyBy-User': String(session?.user?.id ?? '') },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}

/** Resolve the account before mounting the app. */
export async function startSession() {
  session = await request('session');
  return session;
}

/** Owner only. */
export async function publishSource(source) {
  session.source = await request('admin/source', 'PUT', source);
  return session.source;
}

/** A failed read must never be interpreted as a new record. */
function run(operation) {
  pending++;
  const result = queue.then(async () => {
    if (failed) throw new Error('Reload before continuing.');
    return operation();
  });
  queue = result.catch(error => {
    if (!failed) window.dispatchEvent(new CustomEvent('flyby-storage-error', { detail: error.message }));
    failed = true;
  }).finally(() => { pending--; });
  return result;
}

if (hosted) {
  window.addEventListener('beforeunload', event => {
    if (pending) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
}

/** Only a full roster load advances character revisions for the editor. */
export const storage = {
  list: () => run(async () => {
    const rows = await request('characters');
    return rows.map(({ data, revision, playRevision }) => {
      revisions.set(data.id + '/play', playRevision);
      revisions.set(data.id, revision);
      return data;
    });
  }),
  read: key => run(async () => {
    const { data, revision } = await request('characters/' + key);
    if (key.endsWith('/play')) revisions.set(key, revision);
    return data;
  }),
  write: (key, data) => run(async () => {
    const result = await request('characters/' + key, data ? 'PUT' : 'DELETE', {
      data, revision: revisions.get(key) ?? null, playRevision: revisions.get(key + '/play') ?? null,
    });
    revisions.set(key, result.revision);
  }),
};
