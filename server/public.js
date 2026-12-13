const router = require('express').Router();
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { Event, Registration, reserveSeat, releaseSeat } = require('./models');

const EMAIL = /^\S+@\S+\.\S+$/;
const PHONE = /^\+?\d{10,15}$/;
const findLive = (slug) => Event.findOne({ slug, status: { $in: ['published', 'closed'] } });

router.get('/:slug', async (req, res) => {
  const event = await findLive(req.params.slug);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const { orgId, registeredCount, maxRegistrations, ...data } = event.toObject();
  const eventLeft = Math.max(maxRegistrations - registeredCount, 0);
  const now = new Date();
  data.tickets = data.tickets.map((t) => ({
    _id: t._id, name: t.name, left: Math.max(Math.min(t.quantity - t.booked, eventLeft), 0),
  }));
  data.open = event.status === 'published' && event.regStart <= now && now <= event.regEnd &&
    data.tickets.some((t) => t.left > 0);
  res.json(data);
});

// Returns an error message for a bad answer, or null
function check(field, value) {
  const empty = value === undefined || value === '' || (Array.isArray(value) && !value.length);
  if (empty) return field.required ? `${field.label} is required` : null;
  if (field.type === 'checkbox') {
    return Array.isArray(value) && value.every((v) => field.options.includes(v)) ? null : `Invalid ${field.label}`;
  }
  if (typeof value !== 'string' || value.length > 2000) return `Invalid ${field.label}`;
  if (field.type === 'email' && !EMAIL.test(value)) return `Invalid ${field.label}`;
  if (field.type === 'phone' && !PHONE.test(value)) return `Invalid ${field.label}`;
  if (field.type === 'number' && !Number.isFinite(Number(value))) return `${field.label} must be a number`;
  if (['dropdown', 'radio'].includes(field.type) && !field.options.includes(value)) return `Invalid ${field.label}`;
  return null;
}

async function sendConfirmation(reg, event) {
  const { SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_USER || !SMTP_PASS) return false;
  const mailer = nodemailer.createTransport({ service: 'gmail', auth: { user: SMTP_USER, pass: SMTP_PASS } });
  await mailer.sendMail({
    from: SMTP_USER,
    to: reg.email,
    subject: `Registration confirmed: ${event.name}`,
    text: `Hi ${reg.name},\n\nYou are registered for ${event.name}.\nRegistration ID: ${reg.registrationId}`,
  });
  return true;
}

router.post('/:slug/register', async (req, res) => {
  const event = await findLive(req.params.slug);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const { name, email, phone, ticketId, answers = {} } = req.body || {};

  if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Name is required' });
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'Invalid email' });
  if (!PHONE.test(phone)) return res.status(400).json({ error: 'Invalid phone' });
  if (!event.tickets.id(ticketId)) return res.status(400).json({ error: 'Choose a ticket' });

  const clean = {};
  for (const field of event.formFields) {
    const problem = check(field, answers?.[field.key]);
    if (problem) return res.status(400).json({ error: problem });
    clean[field.key] = answers?.[field.key];
  }

  if (!(await reserveSeat(event._id, ticketId))) {
    return res.status(409).json({ error: 'Registration is closed or seats are full' });
  }

  let reg;
  try {
    reg = await Registration.create({
      registrationId: `REG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      orgId: event.orgId, eventId: event._id, ticketId, name, email, phone, answers: clean,
    });
  } catch (err) {
    await releaseSeat(event._id, ticketId);
    if (err.code === 11000) return res.status(409).json({ error: 'This email is already registered' });
    throw err;
  }

  // A mail failure must not undo a successful registration
  const emailed = await sendConfirmation(reg, event).catch((e) => { console.error(e.message); return false; });
  res.status(201).json({ registrationId: reg.registrationId, emailed });
});

module.exports = router;
