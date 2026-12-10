import { useEffect, useState } from 'react';

const input = 'w-full rounded border p-2';

export default function App() {
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSignup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then(setOrg)
      .finally(() => setLoading(false));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(e.target);
    try {
      const res = await fetch(`/api/auth/${isSignup ? 'signup' : 'login'}`, {
        method: 'POST',
        ...(isSignup
          ? { body: form }
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(form)) }),
      });
      const data = await res.json();
      if (res.ok) setOrg(data);
      else setError(data.error);
    } catch {
      setError('Cannot reach the server');
    }
    setBusy(false);
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setOrg(null);
  }

  if (loading) return <p className="p-6">Loading…</p>;

  if (org) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold">Welcome, {org.name}</h1>
        <button className="mt-4 underline" onClick={logout}>Log out</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-3 p-6">
      <h1 className="text-2xl font-bold">{isSignup ? 'Create organization' : 'Log in'}</h1>
      {isSignup && (
        <>
          <input className={input} name="name" placeholder="Organization name" required />
          <input className={input} name="phone" placeholder="Phone" required />
          <textarea className={input} name="description" placeholder="Description" />
          <label className="block text-sm">Logo (max 2 MB)
            <input className={input} name="logo" type="file" accept="image/png,image/jpeg,image/webp" />
          </label>
        </>
      )}
      <input className={input} name="email" type="email" placeholder="Email" required />
      <input className={input} name="password" type="password" placeholder="Password" minLength={8} required />
      {error && <p className="text-red-600">{error}</p>}
      <button className="w-full rounded bg-black p-2 text-white" disabled={busy}>
        {busy ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
      </button>
      <button type="button" className="underline" onClick={() => { setSignup(!isSignup); setError(''); }}>
        {isSignup ? 'I have an account' : 'Create an account'}
      </button>
    </form>
  );
}
