import { useEffect, useState } from 'react';

const input = 'rounded border p-2';

export default function Participants({ event, onClose }) {
  const [filters, setFilters] = useState({ search: '', ticket: '', date: '' });
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const params = new URLSearchParams({ search: filters.search, ticket: filters.ticket });
  if (filters.date) {
    // The chosen day in the viewer's own time zone
    params.set('from', new Date(`${filters.date}T00:00:00`).toISOString());
    params.set('to', new Date(`${filters.date}T23:59:59.999`).toISOString());
  }
  const query = params.toString();

  useEffect(() => {
    let current = true; // ignore replies that arrive after the filters changed
    fetch(`/api/events/${event._id}/participants?${query}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (current) { setList(data); setError(''); }
      })
      .catch(() => current && setError('Could not load participants'));
    return () => { current = false; };
  }, [event._id, query]);

  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  const ticketName = (id) => event.tickets.find((t) => t._id === id)?.name;
  const seatsLeft = event.maxRegistrations - event.registeredCount;

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-6">
      <button className="underline" onClick={onClose}>Back</button>
      <h1 className="text-2xl font-bold">{event.name}</h1>
      <p>Total: {event.registeredCount} · Seats left: {seatsLeft}</p>
      <p>{event.tickets.map((t) => `${t.name}: ${t.booked}/${t.quantity}`).join(' · ')}</p>

      <div className="flex flex-wrap gap-2">
        <input className={input} placeholder="Search name, email, phone" value={filters.search} onChange={set('search')} />
        <select className={input} value={filters.ticket} onChange={set('ticket')}>
          <option value="">All tickets</option>
          {event.tickets.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
        </select>
        <input className={input} type="date" value={filters.date} onChange={set('date')} />
        <a className="rounded bg-black px-4 py-2 text-white" href={`/api/events/${event._id}/participants.csv?${query}`}>Export CSV</a>
      </div>

      {error && <p className="text-red-600">{error}</p>}
      {!list && !error && <p>Loading…</p>}
      {list?.length === 0 && <p className="text-gray-500">No participants found.</p>}
      {list?.map((r) => (
        <details key={r._id} className="rounded border p-3">
          <summary>{r.name} · {r.email} · {ticketName(r.ticketId)}</summary>
          <p>ID: {r.registrationId}</p>
          <p>Phone: {r.phone}</p>
          <p>Registered: {new Date(r.createdAt).toLocaleString()}</p>
          {event.formFields.map((f) => (
            <p key={f.key}>{f.label}: {[r.answers?.[f.key]].flat().join(', ')}</p>
          ))}
        </details>
      ))}
    </div>
  );
}
