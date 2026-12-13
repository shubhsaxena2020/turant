import { useEffect, useState } from 'react';
import { exportProfile, reloadProfile, removeAccount, signout, type Profile } from '../lib/account';
import { clearDashboardDevice } from '../lib/dashboardDevice';
import { Link } from '../router';
import { useAction } from './AccountPages';

export function localTime(value: string | number) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function DashboardAccount({ profile, online, checked }: { profile: Profile | null; online: boolean; checked: boolean }) {
  const op = useAction();
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!checked || !online || !profile) return;
    let live = true;
    void reloadProfile().then(() => { if (live) setStale(false); }, () => { if (live) setStale(true); });
    return () => { live = false; };
  }, [profile?.id, online, checked]);
  return <section className="group" id="dashboard-profile" aria-labelledby="profile-heading">
    <h2 id="profile-heading">Profile and login</h2>
    {!checked && online ? <p role="status">Checking your account…</p> : !profile ? <>
      <p>Sign in to see your profile and recent sign-ins. You can open cases saved in this browser as a guest.</p>
      <Link className="under" href="/signin?from=dashboard">Sign in to your dashboard</Link>
    </> : <>
      <dl className="grid gap-3 break-words">
        {[
          ['Name', profile.name], ['Username and email', profile.email],
          ...(profile.phone ? [['Phone', profile.phone]] : []),
          ['Sign-in method', 'Email and password'], ['Account created', localTime(profile.created_at)],
        ].map(([label, value]) => <div key={label}><dt className="text-sm opacity-75">{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <Link className="under" href="/profile?from=dashboard">Edit name and profile</Link>
      <h3 className="mt-4 font-semibold">Recent sign-ins</h3>
      {profile.recent_signins?.length ? <ul className="divide-y divide-current/20">
        {profile.recent_signins.map((s, i) => <li key={s.at + i} className="flex flex-wrap justify-between gap-x-3 py-2">
          <span>{s.device}</span><time dateTime={s.at}>{localTime(s.at)}</time>
        </li>)}
      </ul> : <p>Not recorded yet</p>}
      {(!online || stale) && <p className="hint">Showing the account details saved on this device.</p>}
      <div className="tools flex flex-wrap gap-x-5">
        <button disabled={!online || op.busy} onClick={() => void op.run(() => signout())}>Sign out</button>
        <button disabled={!online || op.busy} onClick={() => void op.run(() => signout(true))}>Sign out everywhere</button>
      </div>
      {op.message && <p role="alert">{op.message}</p>}
    </>}
  </section>;
}

export function DashboardPrivacy({ profile, online, refresh }: { profile: Profile | null; online: boolean; refresh: () => void }) {
  const op = useAction();
  const [confirm, setConfirm] = useState('');
  const [clear, setClear] = useState('');
  return <section className="group tools" id="dashboard-privacy" aria-labelledby="privacy-heading">
    <h2 id="privacy-heading">Data and privacy</h2>
    <p>Your account stores your login, profile and five most recent sign-ins on the server.</p>
    <p>This browser stores your reports, evidence, reporting steps and session history on this device.</p>
    <p>Anyone using this browser can open its saved cases.</p>
    {profile && <>
      <button disabled={!online || op.busy} onClick={() => void op.run(exportProfile)}>Export my account data (JSON)</button>
      <details><summary>Delete my account</summary>
        <p>Permanently delete your profile, login and sign-in history. Clear this device separately to erase local cases.</p>
        <label>Type DELETE to confirm<input value={confirm} autoComplete="off" onChange={e => setConfirm(e.target.value)} /></label>
        <button className="danger" disabled={!online || op.busy || confirm !== 'DELETE'}
          onClick={() => void op.run(() => removeAccount(confirm))}>Permanently delete account</button>
      </details>
    </>}
    <details><summary>Clear this device</summary>
      <p>Erase all Turant cases, evidence, session records and preferences in this browser for everyone who uses it.
        {profile && (online ? ' This also signs you out.' : ' Connect to the internet to sign out after clearing your records.')}</p>
      <label>Type CLEAR to confirm<input autoComplete="off" value={clear} onChange={e => setClear(e.target.value)} /></label>
      <button className="danger" disabled={op.busy || clear !== 'CLEAR'}
        onClick={() => void op.run(async () => {
          try { await clearDashboardDevice(); } finally { refresh(); }
          setClear('');
          if (profile && online) {
            try { await signout(); }
            catch { throw new Error('Device records cleared. Sign out when your connection is available.'); }
          }
          op.setMessage(profile && !online ? 'Device records cleared. Connect to sign out.' : 'Device data cleared.');
        })}>Erase device data</button>
    </details>
    {profile && !online && <p>Connect to export or delete your account.</p>}
    {op.message && <p role="status">{op.message}</p>}
  </section>;
}
