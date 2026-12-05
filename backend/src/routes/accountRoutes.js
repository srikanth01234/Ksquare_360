const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const User = require('../models/User');
const Role = require('../models/Role');
const Site = require('../models/Site');
const UserAdminLock = require('../models/UserAdminLock');
const { authenticate, requireWorkspace, authorize } = require('../auth/session');
const { modules, all, scoped } = require('../auth/permissions');
const { hashPassword } = require('../auth/password');
const { userData, normalizeEmail, validEmail } = require('../auth/users');
const { httpError, asyncRoute } = require('../auth/http');
const transactionalWrite = require('../utils/transactionalWrite');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 256 * 1024, files: 1, fields: 0 } });

function adminOnly(req, res, next) {
  return req.user.role.key === 'admin' ? next() : next(httpError(403, 'Administrator access is required.'));
}

async function lockAdminChanges() {
  await UserAdminLock.updateOne({ _id: 'account-changes' }, { $inc: { revision: 1 } });
}

async function getUser(id) {
  const user = await User.findById(id).populate('role');
  if (!user) throw httpError(404, 'User not found.');
  return user;
}

async function getAssignment(body) {
  if (!mongoose.isObjectIdOrHexString(body.roleId)) throw httpError(400, 'Select a role.');
  const role = await Role.findById(body.roleId);
  if (!role) throw httpError(400, 'Select a valid role.');
  if (!Array.isArray(body.siteIds) || body.siteIds.some(id => !mongoose.isObjectIdOrHexString(id))) {
    throw httpError(400, 'Select valid sites.');
  }
  const sites = [...new Set(body.siteIds)];
  if (sites.length && await Site.countDocuments({ _id: { $in: sites } }) !== sites.length) {
    throw httpError(400, 'One or more assigned sites do not exist.');
  }
  return { role, sites };
}

function getIdentity(body) {
  const email = normalizeEmail(body.email);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase().replace(/\s+/g, '') : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const designation = typeof body.designation === 'string' ? body.designation.trim().slice(0, 80) : '';
  if (!name || name.length > 100 || !validEmail(email)) throw httpError(400, 'Enter a valid name and email.');
  return { name, email, ...(username ? { username } : {}), phone, designation };
}

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.use(['/users', '/roles'], authenticate, requireWorkspace);

router.get('/users', authorize('users'), asyncRoute(async (req, res) => {
  const users = await User.find().sort({ name: 1, _id: 1 }).populate('role');
  const active = users.filter(user => user.active).length;
  const byRole = Object.values(users.reduce((counts, user) => {
    const key = user.role?.key || 'unassigned';
    counts[key] ||= { name: user.role?.name || 'Unassigned', count: 0 };
    counts[key].count += 1;
    return counts;
  }, {}));
  res.json({ success: true, data: users.map(userData), summary: { total: users.length, active, inactive: users.length - active, byRole } });
}));

router.post('/users', adminOnly, transactionalWrite(async (req, res) => {
  const identity = getIdentity(req.body);
  const { role, sites } = await getAssignment(req.body);
  const passwordHash = await hashPassword(req.body.password);
  const user = await User.create({ ...identity, role: role._id, sites, passwordHash, mustChangePassword: false });
  user.role = role;
  res.status(201).json({ success: true, data: userData(user) });
}));

router.put('/users/:id', adminOnly, transactionalWrite(async (req, res) => {
  await lockAdminChanges();
  const user = await getUser(req.params.id);
  const { role, sites } = await getAssignment(req.body);
  const identity = getIdentity(req.body);
  if (typeof req.body.active !== 'boolean') throw httpError(400, 'Select an account status.');
  const active = req.body.active;
  if (user.role.key === 'admin' && user.active && (role.key !== 'admin' || !active)) {
    const others = await User.countDocuments({ _id: { $ne: user._id }, role: user.role._id, active: true });
    if (!others) throw httpError(409, 'At least one active administrator is required.');
  }
  if (user.active !== active || user.email !== identity.email || !user.role._id.equals(role._id)) user.sessionVersion += 1;
  Object.assign(user, { ...identity, role: role._id, sites, active });
  user.increment();
  await user.save();
  user.role = role;
  res.status(200).json({ success: true, data: userData(user) });
}));

router.post('/users/:id/reset-password', adminOnly, transactionalWrite(async (req, res) => {
  const user = await getUser(req.params.id);
  user.passwordHash = await hashPassword(req.body.password);
  user.mustChangePassword = false;
  user.sessionVersion += 1;
  user.increment();
  await user.save();
  res.status(200).json({ success: true });
}));

function photoType(buffer) {
  if (buffer?.length < 16 || !buffer) return null;
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

router.put('/users/:id/photo', adminOnly, upload.single('photo'), transactionalWrite(async (req, res) => {
  const mime = photoType(req.file?.buffer);
  if (!mime) throw httpError(400, 'Choose a JPEG, PNG, or WebP photo.');
  const user = await getUser(req.params.id);
  user.photo = req.file.buffer;
  user.photoType = mime;
  await user.save();
  res.status(200).json({ success: true, data: userData(user) });
}));

router.get('/roles', authorize('roles'), asyncRoute(async (req, res) => {
  res.json({ success: true, data: await Role.find().sort({ name: 1 }), modules, scoped });
}));

async function saveRole(req, res) {
  const { name, scope, permissions } = req.body;
  const available = scope === 'assigned' ? scoped : all;
  const delegated = available.filter(key => !['users:create', 'users:edit', 'roles:edit'].includes(key));
  if (typeof name !== 'string' || !name.trim() || name.length > 60 || !['all', 'assigned'].includes(scope)
      || !Array.isArray(permissions) || permissions.some(key => !delegated.includes(key))) {
    throw httpError(400, 'Choose a role name, scope, and supported permissions.');
  }
  const role = req.params.id ? await Role.findById(req.params.id) : new Role({ key: new mongoose.Types.ObjectId().toString() });
  if (!role) throw httpError(404, 'Role not found.');
  if (role.key === 'admin') throw httpError(403, 'The Admin role always has full access.');
  Object.assign(role, { name, scope, permissions: [...new Set(permissions)] });
  await role.save();
  res.status(req.params.id ? 200 : 201).json({ success: true, data: role });
}

router.post('/roles', adminOnly, transactionalWrite(saveRole));
router.put('/roles/:id', adminOnly, transactionalWrite(saveRole));

module.exports = router;
