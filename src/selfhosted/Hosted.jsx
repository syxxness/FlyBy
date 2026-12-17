// =============================================================================
// Hosted: instance access and account settings
// =============================================================================
// O QUE FAZ
//   Mount the editor only after authentication. Surface write failures across routes.
//
// FUNÇÕES
//   Login, Account: setup, invitations, access, password change and private roster transfer.
//   Hosted: authentication and save error boundary.
// -----------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import Button from '../components/common/Button';
import { request, startSession } from './client';
import { downloadRoster, restoreRoster } from './backup';
import styles from './Hosted.module.css';

function Login({ setup }) {
  const [join, setJoin] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const action = setup ? 'Create owner account' : join ? 'Create player account' : 'Sign in';
  const submit = async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      await request(setup ? 'setup' : join ? 'join' : 'login', 'POST', values);
      const { user } = await startSession();
      if (!user) throw new Error('Session cookie unavailable. Use localhost or HTTPS.');
      new BroadcastChannel('flyby-auth').postMessage('changed');
      window.location.replace('/');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className={styles.stack}>
      <h1>{setup ? 'Set up FlyBy' : join ? 'Join this table' : 'Welcome to FlyBy'}</h1>
      {setup && <p>Get the one-time code on the Docker host.</p>}
      {setup && <code>docker compose -f compose.hosted.yaml exec flyby cat /data/setup-token</code>}
      {(setup || join) && <label>{setup ? 'Setup code' : 'Invitation code'}<input name="code" required autoComplete="off" /></label>}
      <label>Username<input name="name" autoComplete="username" required maxLength={40} /></label>
      <label>Password<input type="password" name="password" minLength={12} maxLength={256} required autoComplete={setup || join ? 'new-password' : 'current-password'} /></label>
      {(setup || join) && <small>Use at least 12 characters for your password.</small>}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" variant="primary" disabled={busy}>{action}</Button>
      {!setup && <Button variant="link" onClick={() => { setJoin(!join); setError(''); }}>{join ? 'Back to sign in' : 'Use an invitation code'}</Button>}
    </form>
  );
}

function Account({ user }) {
  const [versions, setVersions] = useState([]);
  const [players, setPlayers] = useState([]);
  const [invite, setInvite] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async action => {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };
  const refresh = () => request('admin/users').then(setPlayers);
  useEffect(() => {
    request('snapshots').then(setVersions).catch(e => setMessage(e.message));
    if (user.owner) refresh().catch(e => setMessage(e.message));
  }, [user.owner]);
  return (
    <div className={styles.stack}>
      <h1>{user.name}</h1>
      <p>{user.owner ? 'Instance owner' : 'Player'} · Self-hosted FlyBy</p>
      <Button variant="primary" onClick={() => window.location.assign('/')}>My characters</Button>
      <Button onClick={() => run(async () => {
        await request('logout', 'POST', {});
        new BroadcastChannel('flyby-auth').postMessage('changed');
        window.location.replace('/');
      })} disabled={busy}>Sign out</Button>
      {message && <p role="status">{message}</p>}
      <form className={styles.stack} onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const { password, confirm } = Object.fromEntries(new FormData(form));
        if (password !== confirm) {
          setMessage('The new passwords do not match.');
          return;
        }
        run(async () => {
          await request('password', 'POST', { password });
          form.reset();
          setMessage('Password changed. Other devices were signed out.');
        });
      }}>
        <h2>Change password</h2>
        <input type="text" name="username" value={user.name} autoComplete="username" readOnly hidden />
        <label>New password<input type="password" name="password" minLength={12} maxLength={256} required autoComplete="new-password" /></label>
        <label>Confirm new password<input type="password" name="confirm" minLength={12} maxLength={256} required autoComplete="new-password" /></label>
        <small>Use at least 12 characters. Other devices will be signed out.</small>
        <Button type="submit" disabled={busy}>Change password</Button>
      </form>
      <h2>My backups</h2>
      <p>Includes your characters and play history. Import adds missing characters only. Keep the file private.</p>
      <Button disabled={busy} onClick={() => run(downloadRoster)}>Download roster backup</Button>
      <label>Import roster backup<input type="file" accept=".json" disabled={busy} onChange={event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) run(async () => setMessage(await restoreRoster(file)));
      }} /></label>
      {versions.length > 0 && <form className={styles.stack} onSubmit={event => {
        event.preventDefault();
        const seq = Number(new FormData(event.currentTarget).get('seq'));
        run(async () => {
          const { id } = await request('restore', 'POST', { seq });
          window.location.assign('/build/' + id);
        });
      }}>
        <h2>Earlier saves</h2>
        <label>Before the edit at
          <select name="seq">
            {versions.map(v => <option key={v.seq} value={v.seq}>{v.name} · {new Date(v.saved * 1000).toLocaleString()}</option>)}
          </select>
        </label>
        <Button type="submit" disabled={busy}>Restore as a new character</Button>
      </form>}
      {!!user.owner && <>
        <h2>Players</h2>
        <Button disabled={busy} onClick={() => run(async () => setInvite((await request('admin/invite', 'POST', {})).code))}>Create invitation</Button>
        {invite && <label>Share this single-use code privately. It expires in 24 hours.<input readOnly value={invite} onFocus={e => e.target.select()} /></label>}
        {players.map(p => <Button key={p.id} disabled={busy} onClick={() => run(async () => {
          await request('admin/access', 'POST', { id: p.id, enabled: !p.enabled });
          await refresh();
        })}>{p.enabled ? 'Disable' : 'Enable'} {p.name}</Button>)}
      </>}
    </div>
  );
}

export default function Hosted({ children }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const channel = new BroadcastChannel('flyby-auth');
    channel.onmessage = () => window.location.reload();
    const resume = event => { if (event.persisted) window.location.reload(); };
    window.addEventListener('pageshow', resume);
    const fail = event => setError(event.detail);
    window.addEventListener('flyby-storage-error', fail);
    startSession().then(setState).catch(e => setError(e.message));
    return () => {
      channel.close();
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('flyby-storage-error', fail);
    };
  }, []);
  if (!error && state?.user && window.location.pathname !== '/account') return children;
  return (
    <main className={styles.screen}>
      <section className={styles.card}>
        <img src="/logo.svg" width="52" height="52" alt="FlyBy" />
        {error ? <div className={styles.stack}>
          <h1>Storage unavailable</h1><p role="alert">{error}</p>
          <p>Recent changes may be unsaved. Reload to get the server copy.</p>
          <Button onClick={() => window.location.reload()}>Reload</Button>
        </div> : !state ? <p>Connecting…</p> : state.user ? <Account user={state.user} /> : <Login setup={state.setup} />}
      </section>
    </main>
  );
}
