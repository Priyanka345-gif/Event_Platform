import { useState } from 'react';

const input = 'w-full rounded border p-2';
const fields = [
  ['name', 'Event name', 'text'],
  ['category', 'Category', 'text'],
  ['date', 'Event date', 'date'],
  ['startTime', 'Start time', 'time'],
  ['endTime', 'End time', 'time'],
  ['venue', 'Venue or meeting link', 'text'],
  ['organizer', 'Organizer', 'text'],
  ['contact', 'Contact information', 'text'],
  ['maxRegistrations', 'Maximum registrations', 'number'],
  ['regStart', 'Registration opens', 'datetime-local'],
  ['regEnd', 'Registration closes', 'datetime-local'],
];

export default function EventForm({ onSaved, onCancel }) {
  const [tickets, setTickets] = useState([{ id: 1, name: 'General', quantity: 100 }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (id, key, value) =>
    setTickets(tickets.map((t) => (t.id === id ? { ...t, [key]: value } : t)));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(e.target);
    // Convert local date-times to ISO so the server's time zone does not matter
    for (const key of ['regStart', 'regEnd']) form.set(key, new Date(form.get(key)).toISOString());
    form.set('tickets', JSON.stringify(tickets));
    try {
      const res = await fetch('/api/events', { method: 'POST', body: form });
      if (res.ok) return onSaved();
      setError((await res.json()).error);
    } catch {
      setError('Could not save the event');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded border p-4">
      {fields.map(([name, label, type]) => (
        <label key={name} className="block text-sm">{label}
          <input className={input} name={name} type={type} min={type === 'number' ? 1 : undefined} required />
        </label>
      ))}
      <select className={input} name="mode">
        <option value="offline">Offline</option>
        <option value="online">Online</option>
      </select>
      <textarea className={input} name="description" placeholder="Description" required />
      <label className="block text-sm">Banner (max 2 MB)
        <input className={input} name="banner" type="file" accept="image/png,image/jpeg,image/webp" />
      </label>
      <label className="block text-sm">Event logo (max 2 MB)
        <input className={input} name="logo" type="file" accept="image/png,image/jpeg,image/webp" />
      </label>

      <h3 className="font-semibold">Ticket categories</h3>
      {tickets.map((t) => (
        <div key={t.id} className="flex gap-2">
          <input className={input} placeholder="Name" value={t.name} required
            onChange={(e) => change(t.id, 'name', e.target.value)} />
          <input className={input} type="number" min="1" value={t.quantity} required
            onChange={(e) => change(t.id, 'quantity', e.target.value)} />
          {tickets.length > 1 && (
            <button type="button" onClick={() => setTickets(tickets.filter((x) => x.id !== t.id))}>Remove</button>
          )}
        </div>
      ))}
      <button type="button" className="underline" onClick={() => setTickets([...tickets, { id: Date.now(), name: '', quantity: 1 }])}>
        Add category
      </button>

      {error && <p className="text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button className="rounded bg-black px-4 py-2 text-white" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
