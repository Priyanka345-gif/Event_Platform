const { Schema, model, Types } = require('mongoose');

const Organization = model('Organization', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, required: true },
  passwordHash: { type: String, required: true }, // bcrypt
  logoUrl: String,
  description: String,
}, { timestamps: true }));

const ticketSchema = new Schema({
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  booked: { type: Number, default: 0 },
});

const sectionSchema = new Schema({
  type: { type: String, enum: ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faq', 'contact'] },
  heading: String,
  content: Schema.Types.Mixed, // array order = display order
});

const fieldSchema = new Schema({
  key: { type: String, required: true }, // stable ID, stays when label changes
  label: { type: String, required: true },
  type: { type: String, enum: ['short', 'long', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date'] },
  required: Boolean,
  options: [String],
});

const Event = model('Event', new Schema({
  orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: String,
  category: String,
  date: Date,
  startTime: String,
  endTime: String,
  mode: { type: String, enum: ['online', 'offline'] },
  venue: String,
  organizer: String,
  contact: String,
  bannerUrl: String,
  logoUrl: String,
  theme: { color: String, font: String },
  highlights: [String],
  sections: [sectionSchema],
  formFields: [fieldSchema],
  tickets: [ticketSchema],
  maxRegistrations: { type: Number, required: true },
  registeredCount: { type: Number, default: 0 },
  regStart: Date,
  regEnd: Date,
  status: { type: String, enum: ['draft', 'published', 'closed', 'cancelled'], default: 'draft' },
}, { timestamps: true }));

const registrationSchema = new Schema({
  registrationId: { type: String, required: true, unique: true },
  orgId: { type: Schema.Types.ObjectId, required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  ticketId: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  phone: String,
  answers: { type: Map, of: Schema.Types.Mixed }, // keyed by field.key
}, { timestamps: true });

// Assumption: one registration per email per event
registrationSchema.index({ eventId: 1, email: 1 }, { unique: true });
const Registration = model('Registration', registrationSchema);

// Atomic: checks both limits and increments in a single document update.
// Returns null if registration is not open or seats are full.
function reserveSeat(eventId, ticketId) {
  const tid = new Types.ObjectId(ticketId);
  const now = new Date();
  return Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      regStart: { $lte: now },
      regEnd: { $gte: now },
      $expr: { $and: [
        { $lt: ['$registeredCount', '$maxRegistrations'] },
        { $anyElementTrue: [{ $map: {
          input: '$tickets', as: 't',
          in: { $and: [{ $eq: ['$$t._id', tid] }, { $lt: ['$$t.booked', '$$t.quantity'] }] },
        } }] },
      ] },
    },
    { $inc: { registeredCount: 1, 'tickets.$[t].booked': 1 } },
    { arrayFilters: [{ 't._id': tid }], new: true }
  );
}

// Call if saving the Registration fails (e.g. duplicate email).
function releaseSeat(eventId, ticketId) {
  return Event.updateOne(
    { _id: eventId },
    { $inc: { registeredCount: -1, 'tickets.$[t].booked': -1 } },
    { arrayFilters: [{ 't._id': new Types.ObjectId(ticketId) }] }
  );
}

module.exports = { Organization, Event, Registration, reserveSeat, releaseSeat };
