const express = require('express');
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
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!validEmail(email) || typeof password !== 'string' || Buffer.byteLength(password) > 256) {
    throw httpError(400, 'Enter a valid email and password.');
  }
  await countAttempt('all', 60 * 1000, 120);
  const attempt = await countAttempt('email:' + email, attemptWindow, 8);
  const user = await User.findOne({ email, active: true }).select('+passwordHash').populate('role');
  const hash = user?.passwordHash || await (dummyHash ||= hashPassword(randomBytes(32).toString('hex')));
  const matches = await verifyPassword(hash, password);
  if (!matches || !user?.role) throw httpError(401, 'Email or password is incorrect.');
  await LoginAttempt.deleteOne({ _id: attempt });
  await issueSession(user, res);
  res.json({ success: true, data: userData(user) });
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
  const user = await User.findOne({ _id: req.user._id, sessionVersion: req.user.sessionVersion, active: true }).select('+passwordHash');
  if (!user || !await verifyPassword(user.passwordHash, currentPassword)) throw httpError(400, 'Current password is incorrect.');
  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  user.sessionVersion += 1;
  user.increment();
  await user.save();
  res.status(200).json({ success: true });
}));

router.get('/avatars/:id', authenticate, requireWorkspace, asyncRoute(async (req, res) => {
  const user = await User.findById(req.params.id).select('+photo photoType');
  if (!user?.photo || !user.photoType) throw httpError(404, 'Profile photo not found.');
  res.set('X-Content-Type-Options', 'nosniff').type(user.photoType).send(user.photo);
}));

module.exports = router;
