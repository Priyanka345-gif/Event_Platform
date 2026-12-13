import { useState } from 'react';
import LandingPage from './LandingPage';

const input = 'w-full rounded border p-2';
const TITLES = {
  about: 'About the Event', schedule: 'Event Schedule', speakers: 'Speakers / Guests',
  sponsors: 'Sponsors', venue: 'Venue Details', faq: 'FAQs', contact: 'Contact Information',
};

export default function LandingEditor({ event, onClose }) {
  const [page, setPage] = useState({
    ...event,
    description: event.description || '',
    theme: { color: event.theme?.color || '#4f46e5', font: event.theme?.font || 'sans-serif' },
    highlights: event.highlights || [],
    sections: event.sections || [],
  });
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState('');

  const update = (changes) => setPage((p) => ({ ...p, ...changes }));
  const updateSection = (i, changes) =>
    setPage((p) => ({ ...p, sections: p.sections.map((s, j) => (j === i ? { ...s, ...changes } : s)) }));

  function move(i, step) {
    const sections = [...page.sections];
    [sections[i], sections[i + step]] = [sections[i + step], sections[i]];
    update({ sections });
  }

  async function uploadImage(file, onDone) {
    if (!file) return;
    setMessage('Uploading…');
    const form = new FormData();
    form.append('image', file);
    try {
      const res = await fetch(`/api/events/${event._id}/image`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) return setMessage(data.error);
      onDone(data.url);
      setMessage('Image added. Remember to save.');
    } catch {
      setMessage('Upload failed');
    }
  }

  async function save() {
    setMessage('Saving…');
    try {
      const res = await fetch(`/api/events/${event._id}/page`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(page),
      });
      setMessage(res.ok ? 'Saved' : (await res.json()).error);
    } catch {
      setMessage('Could not save');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-6">
      <div className="flex flex-wrap gap-4">
        <button className="underline" onClick={onClose}>Back</button>
        <button className="underline" onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button>
        <button className="rounded bg-black px-4 py-2 text-white" onClick={save}>Save page</button>
        <span>{message}</span>
      </div>

      {preview ? <LandingPage page={page} /> : (
        <>
          <input className={input} value={page.name} onChange={(e) => update({ name: e.target.value })} />
          <textarea className={input} placeholder="Description" value={page.description}
            onChange={(e) => update({ description: e.target.value })} />
          <textarea className={input} placeholder="Highlights, one per line" value={page.highlights.join('\n')}
            onChange={(e) => update({ highlights: e.target.value.split('\n') })} />
          <label className="block">Banner
            <input className={input} type="file" accept="image/*"
              onChange={(e) => uploadImage(e.target.files[0], (url) => update({ bannerUrl: url }))} />
          </label>
          <div className="flex gap-3">
            <input type="color" value={page.theme.color}
              onChange={(e) => update({ theme: { ...page.theme, color: e.target.value } })} />
            <select className="rounded border p-2" value={page.theme.font}
              onChange={(e) => update({ theme: { ...page.theme, font: e.target.value } })}>
              <option value="sans-serif">Sans</option>
              <option value="serif">Serif</option>
              <option value="monospace">Mono</option>
            </select>
          </div>

          {page.sections.map((s, i) => (
            <div key={i} className="space-y-2 rounded border p-3">
              <input className={input} value={s.heading}
                onChange={(e) => updateSection(i, { heading: e.target.value })} />
              <textarea className={input} rows="3" placeholder="Content" value={s.content?.text || ''}
                onChange={(e) => updateSection(i, { content: { ...s.content, text: e.target.value } })} />
              <input type="file" accept="image/*"
                onChange={(e) => uploadImage(e.target.files[0], (imageUrl) => updateSection(i, { content: { ...s.content, imageUrl } }))} />
              <div className="flex gap-3">
                <button disabled={i === 0} onClick={() => move(i, -1)}>↑ Up</button>
                <button disabled={i === page.sections.length - 1} onClick={() => move(i, 1)}>↓ Down</button>
                <button className="text-red-600" onClick={() => update({ sections: page.sections.filter((_, j) => j !== i) })}>Remove</button>
              </div>
            </div>
          ))}

          <select className={input} value="" onChange={(e) => update({
            sections: [...page.sections, { type: e.target.value, heading: TITLES[e.target.value], content: { text: '' } }],
          })}>
            <option value="" disabled>+ Add section</option>
            {Object.entries(TITLES).map(([type, title]) => <option key={type} value={type}>{title}</option>)}
          </select>
        </>
      )}
    </div>
  );
}
