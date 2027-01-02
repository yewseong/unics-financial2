import React, { useEffect, useRef, useState } from 'react';
import type { Team } from '../team.ts';
import { explain } from '../team.ts';

export const AccountDialog: React.FC<{ team: Team; onClose: () => void }> = ({ team, onClose }) => {
  const box = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState('');
  useEffect(() => { box.current?.showModal(); }, []);

  const run = async (job: () => Promise<unknown>, done = '') => {
    setBusy(true);
    setSays('');
    try { await job(); setSays(done); } catch (e) { setSays(explain(e)); }
    setBusy(false);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'up' && password.length < 8) return setSays('Use a password of at least 8 characters.');
    run(() => (mode === 'in' ? team.signIn(email.trim(), password) : team.signUp(name.trim(), email.trim(), password)));
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const next = invite.trim().toLowerCase();
    if (!next || team.emails.includes(next)) return setInvite('');
    run(() => team.setEmails([...team.emails, next]), `${next} can now sign up and see the scenarios.`);
    setInvite('');
  };
  const who = team.user?.email;
  const title = { loading: 'One moment', off: 'Accounts are not available', out: mode === 'in' ? 'Sign in' : 'Create an account', unverified: 'Confirm your email', new: 'Start the team', waiting: 'Waiting for access', member: 'Your account' }[team.status];
  return (
    <dialog ref={box} className="acc" onClose={onClose} aria-labelledby="acc-title">
      <header><h2 id="acc-title">{title}</h2><button type="button" className="more" onClick={() => box.current?.close()}>Close</button></header>
      {team.status === 'off' && <p>You can still use the simulator and save scenarios on this device.</p>}
      {team.status === 'out' && (
        <>
          <button type="button" className="btn wide" disabled={busy} onClick={() => run(team.google)}>Continue with Google</button>
          <p className="or">or use an email and password</p>
          <form onSubmit={submit}>
            {mode === 'up' && <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required /></label>}
            <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
            <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required /></label>
            <button type="submit" className="btn wide" disabled={busy}>{mode === 'in' ? 'Sign in' : 'Create account'}</button>
          </form>
          <div className="row">
            <button type="button" className="more" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setSays(''); }}>{mode === 'in' ? 'Create an account' : 'I have an account'}</button>
            {mode === 'in' && <button type="button" className="more" disabled={busy} onClick={() => (email.trim() ? run(() => team.reset(email.trim()), 'If that email has an account, a reset link is on its way.') : setSays('Type your email first.'))}>Forgot password</button>}
          </div>
        </>
      )}
      {team.status === 'unverified' && (
        <>
          <p>We sent a link to {who}. Open it, then come back here.</p>
          <button type="button" className="btn wide" disabled={busy} onClick={() => run(team.check, 'Not confirmed yet. Open the link in the email first.')}>I have confirmed it</button>
          <button type="button" className="more" disabled={busy} onClick={() => run(team.resend, 'Sent again. Check your spam folder too.')}>Send it again</button>
        </>
      )}
      {team.status === 'new' && (
        <>
          <p>Nobody has started the team yet. Whoever starts it becomes the owner and chooses who can see the saved scenarios.</p>
          <button type="button" className="btn wide" disabled={busy} onClick={() => run(team.start)}>Start the team as {who}</button>
        </>
      )}
      {team.status === 'waiting' && (
        <>
          <p>Ask the team owner to add {who}. You can use the simulator meanwhile.</p>
          <button type="button" className="btn wide" disabled={busy} onClick={() => run(team.check, 'Not added yet.')}>Check again</button>
        </>
      )}
      {team.isOwner && (
        <>
          <h3>People who can see saved scenarios</h3>
          <ul className="ppl">
            {team.emails.map((x) => (
              <li key={x}><span>{x}{x === team.owner ? ' (owner)' : ''}</span>
                {x !== team.owner && <button type="button" className="more" disabled={busy} aria-label={`Remove ${x}`} onClick={() => run(() => team.setEmails(team.emails.filter((y) => y !== x)), `${x} no longer has access.`)}>Remove</button>}
              </li>
            ))}
          </ul>
          <form onSubmit={add} className="inl"><label>Add someone by email<input type="email" value={invite} onChange={(e) => setInvite(e.target.value)} required /></label><button type="submit" className="btn" disabled={busy}>Add</button></form>
        </>
      )}
      {says && <p role="status" className="says">{says}</p>}
      {team.user && <p className="row"><span>Signed in as {who}</span><button type="button" className="more" onClick={() => run(team.signOut)}>Sign out</button></p>}
    </dialog>
  );
};
