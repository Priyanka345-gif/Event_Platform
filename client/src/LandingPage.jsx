// Used by the editor preview now, and by the public event page later
export default function LandingPage({ page }) {
  const { color, font } = page.theme;
  return (
    <div style={{ fontFamily: font }}>
      {page.bannerUrl && <img src={page.bannerUrl} alt="" className="h-56 w-full object-cover" />}
      <header className="p-6 text-white" style={{ background: color }}>
        <h1 className="text-3xl font-bold">{page.name}</h1>
        <p>{new Date(page.date).toLocaleDateString()} · {page.venue}</p>
      </header>
      <p className="whitespace-pre-line p-6">{page.description}</p>
      {page.highlights.some(Boolean) && (
        <ul className="list-disc px-12">
          {page.highlights.filter(Boolean).map((h, i) => <li key={i}>{h}</li>)}
        </ul>
      )}
      {page.sections.map((s, i) => (
        <section key={i} className="space-y-2 p-6">
          <h2 className="text-xl font-bold" style={{ color }}>{s.heading}</h2>
          <p className="whitespace-pre-line">{s.content?.text}</p>
          {s.content?.imageUrl && <img src={s.content.imageUrl} alt={s.heading} className="max-w-full rounded" />}
        </section>
      ))}
    </div>
  );
}
