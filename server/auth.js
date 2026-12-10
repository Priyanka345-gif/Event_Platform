const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { Organization } = require('./models');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(png|jpeg|webp)$/.test(file.mimetype)),
});

const uploadImage = (file) => new Promise((resolve, reject) => {
  cloudinary.uploader
    .upload_stream({ folder: 'logos' }, (err, res) => (err ? reject(err) : resolve(res.secure_url)))
    .end(file.buffer);
});

function startSession(res, org) {
  const token = jwt.sign({ id: org.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ id: org.id, name: org.name, email: org.email, logoUrl: org.logoUrl });
}

function requireAuth(req, res, next) {
  try {
    const { id } = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    req.org = { id };
    next();
  } catch {
    res.status(401).json({ error: 'Please log in' });
  }
}

router.post('/signup', upload.single('logo'), async (req, res) => {
  const { name, email, phone, password, description } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  if (!/^\+?\d{10,15}$/.test(phone)) return res.status(400).json({ error: 'Invalid phone' });
  if (!password || password.length < 8) {
    return res.status(400).json({ error: 'Password needs 8+ characters' });
  }
  if (await Organization.exists({ email: String(email).toLowerCase() })) {
    return res.status(409).json({ error: 'Email already registered' });
  }
  const logoUrl = req.file ? await uploadImage(req.file) : undefined;
  const passwordHash = await bcrypt.hash(password, 10);
  const org = await Organization.create({ name, email, phone, description, logoUrl, passwordHash });
  startSession(res, org);
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const org = await Organization.findOne({ email: String(email).toLowerCase() });
  const ok = org && (await bcrypt.compare(String(password), org.passwordHash));
  if (!ok) return res.status(401).json({ error: 'Wrong email or password' });
  startSession(res, org);
});

router.post('/logout', (req, res) => res.clearCookie('token').json({ ok: true }));

router.get('/me', requireAuth, async (req, res) => {
  const org = await Organization.findById(req.org.id).select('name email logoUrl');
  if (!org) return res.status(401).json({ error: 'Please log in' });
  res.json(org);
});

module.exports = { router, requireAuth };
