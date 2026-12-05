const express = require('express');
const multer = require('multer');
const { createHash, randomBytes } = require('node:crypto');
const User = require('../models/User');
const AuthSession = require('../models/AuthSession');
const LoginAttempt = require('../models/LoginAttempt');
const { authenticate, requireWorkspace, issueSession, clearSession } = require('../auth/session');
const { httpError, asyncRoute } = require('../auth/http');
const { hashPassword, verifyPassword } = require('../auth/password');
const { userData, normalizeEmail, validEmail } = require('../auth/users');
const transactionalWrite = require('../utils/transactionalWrite');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 256 * 1024, files: 1, fields: 0 } });
const attemptWindow = 15 * 60 * 1000;
let dummyHash;

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

async function countAttempt(key, window, max) {
  const tick = Math.floor(Date.now() / window);
  const id = createHash('sha256').update(key + ':' + tick).digest('hex');
  const row = await LoginAttempt.findOneAndUpdate({ _id: id }, {
    $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((tick + 1) * window) },
  }, { new: true, upsert: true });
  if (row.count > max) throw httpError(429, 'Too many sign-in attempts. Try again later.');
  return id;
}

router.post('/login', asyncRoute(async (req, res) => {
  const identifier = normalizeEmail(req.body?.email || req.body?.username || req.body?.identifier);
  const password = req.body?.password;
  if (!identifier || typeof password !== 'string' || Buffer.byteLength(password) > 256) {
    throw httpError(400, 'Enter a valid email or username and password.');
  }
  await countAttempt('all', 60 * 1000, 120);
  const attempt = await countAttempt('login:' + identifier, attemptWindow, 8);
  const user = await User.findOne({
    active: true,
    $or: [{ email: identifier }, { username: identifier }],
  }).select('+passwordHash').populate('role');
  const hash = user?.passwordHash || await (dummyHash ||= hashPassword(randomBytes(32).toString('hex')));
  const matches = await verifyPassword(hash, password);
  if (!matches || !user?.role) throw httpError(401, 'Username/email or password is incorrect.');
  await LoginAttempt.deleteOne({ _id: attempt });
  const token = await issueSession(user, res);
  res.json({ success: true, token, data: userData(user) });
}));

router.get('/me', authenticate, (req, res) => res.json({ success: true, data: userData(req.user) }));
router.post('/logout', authenticate, asyncRoute(async (req, res) => {
  await AuthSession.deleteOne({ _id: req.authSession._id });
  clearSession(res);
  res.json({ success: true });
}));

router.post('/password', authenticate, transactionalWrite(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || Buffer.byteLength(currentPassword) > 256 || currentPassword === newPassword) {
    throw httpError(400, 'Choose a different password and enter your current password.');
  }
  const user = await User.findOne({ _id: req.user._id, sessionVersion: req.user.sessionVersion, active: true }).select('+passwordHash').populate('role');
  if (!user || !await verifyPassword(user.passwordHash, currentPassword)) throw httpError(400, 'Current password is incorrect.');
  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  user.sessionVersion += 1;
  user.increment();
  await user.save();
  const token = await issueSession(user, res);
  res.status(200).json({ success: true, token, data: userData(user) });
}));

router.put('/profile', authenticate, transactionalWrite(async (req, res) => {
  const { name, username, email, phone, designation, bio } = req.body || {};
  const user = await User.findOne({ _id: req.user._id, active: true }).populate('role');
  if (!user) throw httpError(404, 'User not found.');

  if (typeof name === 'string' && name.trim()) user.name = name.trim().slice(0, 100);
  if (typeof email === 'string' && email.trim()) {
    const cleanEmail = normalizeEmail(email);
    if (!validEmail(cleanEmail)) throw httpError(400, 'Enter a valid email address.');
    user.email = cleanEmail;
  }
  if (username !== undefined) {
    const cleanUsername = normalizeEmail(username).replace(/\s+/g, '');
    user.username = cleanUsername || undefined;
  }
  if (phone !== undefined) user.phone = String(phone || '').trim().slice(0, 30);
  if (designation !== undefined) user.designation = String(designation || '').trim().slice(0, 80);
  if (bio !== undefined) user.bio = String(bio || '').trim().slice(0, 300);

  await user.save();
  res.status(200).json({ success: true, data: userData(user) });
}));

router.put('/profile/photo', authenticate, upload.single('photo'), transactionalWrite(async (req, res) => {
  const buf = req.file?.buffer;
  if (!buf || buf.length < 16) throw httpError(400, 'Choose a JPEG, PNG, or WebP photo.');
  let mime = null;
  if (buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) mime = 'image/png';
  else if (buf.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) mime = 'image/jpeg';
  else if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') mime = 'image/webp';
  if (!mime) throw httpError(400, 'Choose a JPEG, PNG, or WebP photo.');

  const user = await User.findOne({ _id: req.user._id, active: true }).populate('role');
  if (!user) throw httpError(404, 'User not found.');
  user.photo = buf;
  user.photoType = mime;
  await user.save();
  res.status(200).json({ success: true, data: userData(user) });
}));

router.get('/activity', authenticate, asyncRoute(async (req, res) => {
  const sessions = await AuthSession.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(15)
    .lean();
  const now = Date.now();
  const data = sessions.map((s) => ({
    _id: s._id,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    isCurrent: String(s._id) === String(req.authSession?._id),
    active: new Date(s.expiresAt).getTime() > now,
  }));
  res.json({ success: true, data });
}));

router.get('/avatars/:id', authenticate, requireWorkspace, asyncRoute(async (req, res) => {
  const user = await User.findById(req.params.id).select('+photo photoType');
  if (!user?.photo || !user.photoType) throw httpError(404, 'Profile photo not found.');
  res.set('X-Content-Type-Options', 'nosniff').type(user.photoType).send(user.photo);
}));

module.exports = router;
