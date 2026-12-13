import { useState } from 'react';

const input = 'w-full rounded border p-2';
const TYPES = ['short', 'long', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date'];

export default function FormBuilder({ event, onClose }) {
  const [fields, setFields] = useState(event.formFields || []);
  const [message, setMessage] = useState('');
  const change = (key, changes) => setFields(fields.map((f) => (f.key === key ? { ...f, ...changes } : f)));

  async function save() {
    const res = await fetch(`/api/events/${event._id}/form`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formFields: fields }),
    });
    setMessage(res.ok ? 'Saved' : (await res.json()).error);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3 p-6">
      <button className="underline" onClick={onClose}>Back</button>
      <p>Name, email and phone are always collected. Add other fields here.</p>
      {fields.map((f) => (
        <div key={f.key} className="space-y-2 rounded border p-3">
          <input className={input} placeholder="Label, e.g. College" value={f.label}
            onChange={(e) => change(f.key, { label: e.target.value })} />
          <select className={input} value={f.type} onChange={(e) => change(f.key, { type: e.target.value })}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          {['dropdown', 'radio', 'checkbox'].includes(f.type) && (
            <textarea className={input} placeholder="Options, one per line" value={(f.options || []).join('\n')}
              onChange={(e) => change(f.key, { options: e.target.value.split('\n') })} />
          )}
          <label className="mr-4">
            <input type="checkbox" checked={!!f.required} onChange={(e) => change(f.key, { required: e.target.checked })} /> Required
          </label>
          <button className="text-red-600" onClick={() => setFields(fields.filter((x) => x.key !== f.key))}>Remove</button>
        </div>
      ))}
      <div className="flex gap-4">
        <button className="underline" onClick={() => setFields([...fields, { key: `f${Date.now()}`, label: '', type: 'short' }])}>Add field</button>
        <button className="rounded bg-black px-4 py-2 text-white" onClick={save}>Save form</button>
        <span>{message}</span>
      </div>
    </div>
  );
}
