import { useEffect, useState } from 'react';
import EventForm from './EventForm';

export default function Dashboard({ org, onLogout }) {
  const [events, setEvents] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await fetch('/api/events');
      if (!res.ok) throw new Error();
      setEvents(await res.json());
      setError('');
    } catch {
      setError('Could not load events');
    }
  }

  useEffect(() => { load(); }, []);

  async function remove(id) {
    if (!window.confirm('Delete this event and its registrations?')) return;
    const res = await fetch(`/api/events/${id}`, { method: 'DELETE' });
    if (res.ok) load();
    else setError('Could not delete the event');
  }

  const total = events?.reduce((sum, e) => sum + e.registeredCount, 0) ?? 0;
  const active = events?.filter((e) => e.status === 'published').length ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6">
      <div className="flex justify-between">
        <h1 className="text-2xl font-bold">{org.name}</h1>
        <button className="underline" onClick={onLogout}>Log out</button>
      </div>
      <p>Events: {events?.length ?? 0} · Active: {active} · Registrations: {total}</p>
      {error && <p className="text-red-600">{error}</p>}

      {creating ? (
        <EventForm onCancel={() => setCreating(false)} onSaved={() => { setCreating(false); load(); }} />
      ) : (
        <button className="rounded bg-black px-4 py-2 text-white" onClick={() => setCreating(true)}>
          Create event
        </button>
      )}

      {!events && !error && <p>Loading…</p>}
      {events?.length === 0 && <p className="text-gray-500">No events yet.</p>}
      {events?.map((e) => (
        <div key={e._id} className="flex justify-between rounded border p-3">
          <div>
            <h2 className="font-semibold">{e.name}</h2>
            <p className="text-sm text-gray-500">
              {new Date(e.date).toLocaleDateString()} · {e.status} · {e.tickets.map((t) => `${t.name} (${t.quantity})`).join(', ')}
            </p>
          </div>
          <button className="text-red-600" onClick={() => remove(e._id)}>Delete</button>
        </div>
      ))}
    </div>
  );
}
