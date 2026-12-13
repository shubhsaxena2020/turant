import { useId, useState, type InputHTMLAttributes, type FormEvent } from 'react';
import { authenticate, exportProfile, removeAccount, saveProfile, signout, type Profile } from '../lib/account';
import { deleteAllCases } from '../lib/caseStore';
import { deleteAllReports } from '../lib/storage';
import { Link, navigate } from '../router';
import { LANGS } from '../i18n/strings';
import { TOP_BANKS } from '../lib/choices';
import { PRIVACY, Title } from './Journey';
import { VoiceSettings } from '../components/VoiceSettings';
import { voiceLocales, voicesFor, type VoiceLocale } from '../lib/voiceChoice';
import { reactHead } from '../head/activity';
import { WarmIcon } from '../components/WarmIcon';

function Field(props:InputHTMLAttributes<HTMLInputElement>) {
  const id=useId();
  const [error,setError]=useState('');
  const validate=(el:HTMLInputElement)=>setError(el.validationMessage);
  return <>
    <input {...props}
      aria-invalid={error ? true : undefined}
      aria-describedby={[props['aria-describedby'],error ? id : ''].filter(Boolean).join(' ') || undefined}
      onBlur={e=>{if(e.currentTarget.value || error) validate(e.currentTarget);}}
      onInvalid={e=>{validate(e.currentTarget);reactHead('error');}}
      onChange={e=>{if(error) validate(e.currentTarget);props.onChange?.(e);}} />
    {error && <small id={id} className="field-error" role="alert">{error}</small>}
  </>;
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  async function run(job: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await job();
      reactHead('success');
    } catch (e) {
      reactHead('error');
      setMessage(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, setMessage, run };
}
export function afterLogin(signup: boolean) {
  if (signup) return '/profile?welcome=1';
  const from = new URLSearchParams(location.search).get('from');
  return from === 'admin' ? '/admin' : from === 'dashboard' ? '/dashboard' : '/home';
}
export function Credentials({ signup, online }: { signup: boolean; online: boolean }) {
  const op = useAction(),
    [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const pwId = useId();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const destination = afterLogin(signup);
    void op.run(async () => {
      await authenticate(signup ? 'signup' : 'signin', {
        email: String(data.get('email')),
        password,
        ...(signup ? { name: String(data.get('name')) } : {}),
      });
      navigate(destination, true);
    });
  }
  return (
    <main className="page light account-page credentials-page">
      <header className="warm-cap mail-cap">
      <p className="kicker">
        <i /> Turant account
      </p>
      <Title lead={signup ? 'Create an' : 'Welcome'} accent={signup ? 'account.' : 'back.'} />
      <p>{signup ? 'Save your profile for future reports.' : 'Sign in to use your saved profile.'}</p>
      </header>
      <form onSubmit={submit} className="form">
        <fieldset disabled={op.busy || !online}>
          <h2>{signup ? 'Create your profile' : 'Sign in with email'}</h2>
          {signup && (
            <label>
              Name
              <Field name="name" autoComplete="name" required maxLength={80} />
            </label>
          )}
          <label>
            Email
            <Field name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <label>
            Password
            <span className="pw">
            <Field
              id={pwId}
              aria-label="Password"
              name="password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={signup ? 10 : 1}
              maxLength={256}
              required
              aria-describedby={signup ? 'strength' : undefined}
            />
            <button
              type="button"
              className="pw-toggle"
              aria-controls={pwId}
              aria-pressed={showPw}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowPw((v) => !v)}
            >
              {showPw ? 'Hide' : 'Show'}
            </button>
            </span>
          </label>
          {signup && (
            <p className="hint" id="strength">
              {password.length >= 10 ? 'Length requirement met.' : 'Use at least 10 characters.'} A few unrelated
              words make a stronger password.
            </p>
          )}
          {signup && <p className="privacy">{PRIVACY}</p>}
          <button className="action">
            {signup ? 'Create account' : 'Sign in'} <span aria-hidden>→</span>
          </button>
        </fieldset>
      </form>
      <p role="status">{op.message || (!online ? 'Connect to the internet to use your account.' : '')}</p>
      {signup ? (
        <Link className="under" href="/signin">
          Already have an account? Sign in
        </Link>
      ) : (
        <>
          <p className="hint">Password reset and account support are unavailable.</p>
          <Link className="under" href="/signup">
            Create a new account
          </Link>
        </>
      )}
      <Link className="quiet-button" href="/report?view=home">Continue without an account</Link>
      <p className="local-note"><WarmIcon name="lock" />Your cases are saved on this phone.</p>
    </main>
  );
}
export function ProfilePage({ profile, online }: { profile: Profile; online: boolean }) {
  const [p, set] = useState(profile),
    [confirm, setConfirm] = useState(''),
    [removeReports, setRemoveReports] = useState(false),
    op = useAction();
  const [previewLocale, setPreviewLocale] = useState<VoiceLocale | null>(null);
  const voiceLocale = previewLocale ?? p.speech_lang;
  const welcome = new URLSearchParams(location.search).get('welcome') === '1';
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => set((old) => ({ ...old, [key]: value }));
  function exit(all = false) {
    void op.run(async () => {
      await signout(all);
      navigate('/', true);
    });
  }
  return (
    <main className="page light account-page profile-page">
      <header className="warm-cap"><p className="cap-label">Your profile</p>
        <div className="profile-id"><span aria-hidden="true">{profile.name.trim().slice(0, 1)}</span>
          <div><h1>{profile.name}</h1><p>{profile.email}</p></div></div>
      </header>
      {welcome && <p className="lead">Add the details you want in your complaint. You can skip this step.</p>}
      {welcome && (
        <Link className="under" href="/home">
          Skip for now →
        </Link>
      )}
      <form
        className="form profile-form"
        onInvalidCapture={e => { const group = (e.target as HTMLElement).closest('details'); if (group) group.open = true; }}
        onSubmit={(e) => {
          e.preventDefault();
          void op.run(async () => {
            await saveProfile(p);
            navigate(new URLSearchParams(location.search).get('from') === 'dashboard' ? '/dashboard' : '/home');
          });
        }}
      >
        <fieldset disabled={!online || op.busy}>
          <h2>Preferences</h2>
          <details className="setting-row" open={welcome || undefined}>
            <summary><i><WarmIcon name="profile" /></i><span>Personal details<small>{p.name}</small></span></summary>
            <div className="setting-body">
              {(
                [
                  ['name', 'Name', 'name'],
                  ['phone', 'Mobile number (optional)', 'tel'],
                  ['state', 'State (optional)', 'address-level1'],
                  ['city', 'City (optional)', 'address-level2'],
                ] as const
              ).map(([key, label, auto]) => (
                <label key={key}>
                  {label}
                  <Field
                    value={p[key]}
                    onChange={(e) => update(key, e.target.value)}
                    autoComplete={auto}
                    required={key === 'name'}
                    maxLength={key === 'phone' ? 13 : 80}
                    type={key === 'phone' ? 'tel' : 'text'}
                    pattern={key === 'phone' ? '(\\+91)?[6-9][0-9]{9}' : undefined}
                  />
                </label>
              ))}
            </div>
          </details>
          <details className="setting-row">
            <summary><i><WarmIcon name="bank" /></i><span>Saved bank<small>{p.bank || 'Choose a bank'}</small></span></summary>
            <div className="setting-body">
              <label>
                Primary bank (optional)
                <select value={p.bank} onChange={(e) => update('bank', e.target.value)}>
                  <option value="">Choose a bank</option>
                  {TOP_BANKS.map((b) => <option key={b}>{b}</option>)}
                </select>
              </label>
            </div>
          </details>
          <details className="setting-row">
            <summary><i><WarmIcon name="speak" /></i><span>Language and voice<small>{LANGS.find(l => l.code === p.speech_lang)?.english} · Voice replies {p.voice_on ? 'on' : 'off'}</small></span></summary>
            <div className="setting-body">
              <label>
                Preferred speech language
                <select
                  value={p.speech_lang}
                  onChange={(e) => update('speech_lang', e.target.value as Profile['speech_lang'])}
                >
                  {LANGS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.code === 'en-IN' ? 'English (India)' : l.english}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={p.voice_on} onChange={(e) => update('voice_on', e.target.checked)} />
                Voice replies
              </label>
            </div>
          </details>
          <button className="action">
            Save profile <span aria-hidden>→</span>
          </button>
        </fieldset>
      </form>
      <p role="status">{op.message}</p>
      <details className="group voice-settings-group">
        <summary>Voice settings</summary>
        <section aria-label="Voice settings">
          <div className="form">
            <label>Voice preview language
              <select value={voiceLocale} onChange={e => setPreviewLocale(e.target.value as VoiceLocale)}>
                {voiceLocales.map(code => <option key={code} value={code}>{voicesFor(code)!.language}</option>)}
              </select>
            </label>
          </div>
          <VoiceSettings key={voiceLocale} lang={voiceLocale} />
        </section>
      </details>
      <fieldset className="group tools" disabled={!online || op.busy}>
        <legend>Account settings</legend>
        <button onClick={() => void op.run(exportProfile)}>Download my data (JSON)</button>
        <button onClick={() => exit()}>Sign out</button>
        <button onClick={() => exit(true)}>Sign out of all devices</button>
        <details>
          <summary>Delete account</summary>
          <p>Your profile will be permanently deleted. You can keep the reports on this phone.</p>
          <label>
            Type DELETE to confirm
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={removeReports} onChange={(e) => setRemoveReports(e.target.checked)} />
            Delete my reports on this phone
          </label>
          <button
            className="danger"
            disabled={confirm !== 'DELETE'}
            onClick={() =>
              void op.run(async () => {
                await removeAccount(confirm);
                if (removeReports) await Promise.all([deleteAllReports(), deleteAllCases()]);
                navigate('/', true);
              })
            }
          >
            Permanently delete account
          </button>
        </details>
      </fieldset>
      <p className="local-note"><WarmIcon name="lock" />{PRIVACY}</p>
    </main>
  );
}
