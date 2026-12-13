import { useEffect, useState } from 'react';
import LandingPage from './LandingPage';

const input = 'w-full rounded border p-2';
const HTML_TYPES = { short: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' };

export default function PublicEvent({ slug }) {
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/public/${slug}`)
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) setEvent(data);
        else setError(data.error);
      })
      .catch(() => setError('Could not load the event'));
  }, [slug]);

  async function register(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(e.target);
    const answers = {};
    for (const f of event.formFields) {
      answers[f.key] = f.type === 'checkbox' ? form.getAll(f.key) : form.get(f.key);
    }
    const { name, email, phone, ticketId } = Object.fromEntries(form);
    try {
      const res = await fetch(`/api/public/${slug}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, ticketId, answers }),
      });
      const data = await res.json();
      if (res.ok) setDone(data);
      else setError(data.error);
    } catch {
      setError('Could not register. Please try again.');
    }
    setBusy(false);
  }

  function renderField(f) {
    const props = { name: f.key, required: f.required, className: input };
    if (f.type === 'long') return <textarea {...props} />;
    if (f.type === 'dropdown') {
      return (
        <select {...props}>
          <option value="">Select</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      );
    }
    if (f.type === 'radio' || f.type === 'checkbox') {
      return f.options.map((o) => (
        <label key={o} className="mr-4">
          <input type={f.type} name={f.key} value={o} required={f.type === 'radio' && f.required} /> {o}
        </label>
      ));
    }
    return <input {...props} type={HTML_TYPES[f.type]} />;
  }

  if (!event) return <p className="p-6">{error || 'Loading…'}</p>;

  if (done) {
    return (
      <div className="p-6 text-center">
        <h1 className="text-2xl font-bold">You are registered!</h1>
        <p>Your registration ID is <b>{done.registrationId}</b></p>
        {done.emailed && <p>A confirmation email has been sent.</p>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <LandingPage page={{ ...event, highlights: event.highlights || [], theme: { color: '#4f46e5', font: 'sans-serif', ...event.theme } }} />
      {!event.open ? <p className="p-6 font-semibold">Registration is not open.</p> : (
        <form onSubmit={register} className="space-y-3 p-6">
          <h2 className="text-xl font-bold">Register</h2>
          <input className={input} name="name" placeholder="Full name" required />
          <input className={input} name="email" type="email" placeholder="Email" required />
          <input className={input} name="phone" placeholder="Phone" required />
          {event.formFields.map((f) => (
            <div key={f.key}>
              <p>{f.label}{f.required && ' *'}</p>
              {renderField(f)}
            </div>
          ))}
          <select className={input} name="ticketId" required>
            {event.tickets.map((t) => (
              <option key={t._id} value={t._id} disabled={!t.left}>{t.name} ({t.left} seats left)</option>
            ))}
          </select>
          {error && <p className="text-red-600">{error}</p>}
          <button className="w-full rounded bg-black p-2 text-white" disabled={busy}>{busy ? 'Registering…' : 'Register'}</button>
        </form>
      )}
    </div>
  );
}
