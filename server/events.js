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

router.delete('/:id', async (req, res) => {
  const event = await Event.findOneAndDelete({ _id: req.params.id, orgId: req.org.id });
  if (!event) return res.status(404).json({ error: 'Event not found' });
  await Registration.deleteMany({ eventId: event._id });
  res.json({ ok: true });
});

module.exports = router;
