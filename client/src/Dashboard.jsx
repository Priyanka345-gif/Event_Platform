import { useEffect, useState } from 'react';
import EventForm from './EventForm';
import LandingEditor from './LandingEditor';
import FormBuilder from './FormBuilder';
import Participants from './Participants';

export default function Dashboard({ org, onLogout }) {
  const [events, setEvents] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [formFor, setFormFor] = useState(null);
  const [peopleFor, setPeopleFor] = useState(null);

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

  async function setStatus(id, status) {
    const res = await fetch(`/api/events/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
    else setError('Could not change the status');
  }

  if (peopleFor) {
    return <Participants event={peopleFor} onClose={() => { setPeopleFor(null); load(); }} />;
  }

  if (formFor) {
    return <FormBuilder event={formFor} onClose={() => { setFormFor(null); load(); }} />;
  }

  if (editing) {
    return <LandingEditor event={editing} onClose={() => { setEditing(null); load(); }} />;
  }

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
        <div key={e._id} className="flex flex-wrap justify-between gap-3 rounded border p-3">
          <div>
            <h2 className="font-semibold">{e.name}</h2>
            <p className="text-sm text-gray-500">
              {new Date(e.date).toLocaleDateString()} · {e.status} · {e.tickets.map((t) => `${t.name} (${t.quantity})`).join(', ')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button className="underline" onClick={() => setPeopleFor(e)}>Participants</button>
            <button className="underline" onClick={() => setEditing(e)}>Edit page</button>
            <button className="underline" onClick={() => setFormFor(e)}>Edit form</button>
            <button className="underline" onClick={() => setStatus(e._id, e.status === 'published' ? 'draft' : 'published')}>
              {e.status === 'published' ? 'Unpublish' : 'Publish'}
            </button>
            {e.status === 'published' && (
              <>
                <button className="underline" onClick={() => setStatus(e._id, 'closed')}>Close registrations</button>
                <a className="underline" href={`/event/${e.slug}`} target="_blank" rel="noreferrer">Public link</a>
              </>
            )}
            <button className="text-red-600" onClick={() => remove(e._id)}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  );
}
