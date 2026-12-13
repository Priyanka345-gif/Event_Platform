const router = require('express').Router();
const crypto = require('crypto');
const { Event, Registration } = require('./models');
const { requireAuth } = require('./auth');
const { upload, uploadImage } = require('./upload');

router.use(requireAuth); // every route below needs a logged-in organization

const slugify = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event';

router.get('/', async (req, res) => {
  const events = await Event.find({ orgId: req.org.id }).sort({ date: -1 });
  res.json(events);
});

const images = upload.fields([{ name: 'banner', maxCount: 1 }, { name: 'logo', maxCount: 1 }]);

router.post('/', images, async (req, res) => {
  const b = req.body || {};
  let tickets;
  try {
    tickets = JSON.parse(b.tickets);
  } catch {
    return res.status(400).json({ error: 'Invalid ticket data' });
  }

  const max = Number(b.maxRegistrations);
  const valid = Array.isArray(tickets) && tickets.length > 0 &&
    tickets.every((t) => t?.name?.trim() && Number.isInteger(Number(t.quantity)) && t.quantity > 0);
  if (!b.name?.trim() || !b.date) return res.status(400).json({ error: 'Name and date are required' });
  if (!valid) return res.status(400).json({ error: 'Each ticket needs a name and quantity' });
  if (!Number.isInteger(max) || max < 1) return res.status(400).json({ error: 'Invalid registration limit' });
  if (!(new Date(b.regStart) < new Date(b.regEnd))) {
    return res.status(400).json({ error: 'Registration must end after it starts' });
  }
  if (b.endTime && b.startTime && b.endTime <= b.startTime) {
    return res.status(400).json({ error: 'End time must be after start time' });
  }

  let slug = slugify(b.name);
  if (await Event.exists({ slug })) slug += `-${crypto.randomBytes(3).toString('hex')}`;

  const { banner, logo } = req.files || {};
  // List the allowed fields so a client cannot set orgId, status or counts
  const event = await Event.create({
    orgId: req.org.id,
    slug,
    name: b.name,
    description: b.description,
    category: b.category,
    date: b.date,
    startTime: b.startTime,
    endTime: b.endTime,
    mode: b.mode,
    venue: b.venue,
    organizer: b.organizer,
    contact: b.contact,
    maxRegistrations: max,
    regStart: b.regStart,
    regEnd: b.regEnd,
    tickets: tickets.map((t) => ({ name: t.name, quantity: Number(t.quantity) })),
    bannerUrl: banner ? await uploadImage(banner[0], 'banners') : undefined,
    logoUrl: logo ? await uploadImage(logo[0], 'event-logos') : undefined,
  });
  res.status(201).json(event);
});

const TYPES = ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faq', 'contact'];
const FONTS = ['sans-serif', 'serif', 'monospace'];
const findOwn = (req) => Event.findOne({ _id: req.params.id, orgId: req.org.id });

router.post('/:id/image', upload.single('image'), async (req, res) => {
  if (!(await findOwn(req))) return res.status(404).json({ error: 'Event not found' });
  if (!req.file) return res.status(400).json({ error: 'Choose a PNG, JPG or WEBP image' });
  res.json({ url: await uploadImage(req.file, 'pages') });
});

router.put('/:id/page', async (req, res) => {
  const event = await findOwn(req);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const { name, description, bannerUrl, theme, highlights, sections } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Page heading is required' });
  if (!/^#[0-9a-f]{6}$/i.test(theme?.color) || !FONTS.includes(theme?.font)) {
    return res.status(400).json({ error: 'Invalid theme' });
  }
  if (!Array.isArray(sections) || !sections.every((s) => TYPES.includes(s?.type))) {
    return res.status(400).json({ error: 'Invalid sections' });
  }
  event.set({ name, description, bannerUrl, theme, highlights, sections });
  await event.save();
  res.json(event);
});

router.patch('/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['draft', 'published', 'closed'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const event = await findOwn(req);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  event.status = status;
  await event.save();
  res.json(event);
});

router.put('/:id/form', async (req, res) => {
  const event = await findOwn(req);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const { formFields } = req.body;
  const needsOptions = (f) => ['dropdown', 'radio', 'checkbox'].includes(f.type);
  const valid = Array.isArray(formFields) && formFields.every(
    (f) => /^f\d+$/.test(f?.key) && f.label?.trim() && (!needsOptions(f) || f.options?.some((o) => o.trim())),
  );
  if (!valid) return res.status(400).json({ error: 'Every field needs a label, and choice fields need options' });
  event.formFields = formFields.map((f) => ({
    ...f, options: (f.options || []).map((o) => o.trim()).filter(Boolean),
  }));
  await event.save();
  res.json(event);
});

// One query builder, so the list and the CSV export always match
function participantQuery(event, { search, ticket, from, to }) {
  const query = { eventId: event._id };
  if (search) {
    const safe = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    query.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }
  if (ticket) query.ticketId = String(ticket);
  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(String(from));
    if (to) query.createdAt.$lte = new Date(String(to));
  }
  return query;
}

// Quote every cell and stop spreadsheet apps from running a value as a formula
const csvCell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

router.get('/:id/participants', async (req, res) => {
  const event = await findOwn(req);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const list = await Registration.find(participantQuery(event, req.query)).sort({ createdAt: -1 });
  res.json(list);
});

router.get('/:id/participants.csv', async (req, res) => {
  const event = await findOwn(req);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const list = await Registration.find(participantQuery(event, req.query)).sort({ createdAt: -1 });
  const header = ['Registration ID', 'Name', 'Email', 'Phone', 'Ticket', 'Registered at',
    ...event.formFields.map((f) => f.label)];
  const rows = list.map((r) => [
    r.registrationId, r.name, r.email, r.phone, event.tickets.id(r.ticketId)?.name,
    r.createdAt.toISOString(),
    ...event.formFields.map((f) => [r.answers?.get(f.key)].flat().join('; ')),
  ]);
  res.attachment(`${event.slug}-participants.csv`);
  res.send([header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'));
});

router.delete('/:id', async (req, res) => {
  const event = await Event.findOneAndDelete({ _id: req.params.id, orgId: req.org.id });
  if (!event) return res.status(404).json({ error: 'Event not found' });
  await Registration.deleteMany({ eventId: event._id });
  res.json({ ok: true });
});

module.exports = router;
