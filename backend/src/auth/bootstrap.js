const mongoose = require('mongoose');
mongoose.set('transactionAsyncLocalStorage', true);
const Role = require('../models/Role');
const User = require('../models/User');
const UserAdminLock = require('../models/UserAdminLock');
const { hashPassword } = require('./password');
const { normalizeEmail, validEmail } = require('./users');

async function initializeAccess() {
  await Promise.all([Role.init(), User.init(), UserAdminLock.init()]);
  await Role.seedDefaults();
  await UserAdminLock.updateOne({ _id: 'account-changes' }, { $setOnInsert: { revision: 0 } }, { upsert: true });

  // Ensure a default Admin account exists so login works out of the box
  const adminRole = await Role.findOne({ key: 'admin' });
  if (adminRole && !(await User.exists({ active: true, role: adminRole._id }))) {
    const defaultEmail = normalizeEmail(process.env.BOOTSTRAP_ADMIN_EMAIL || 'admin@ksquare.com');
    const defaultName = (process.env.BOOTSTRAP_ADMIN_NAME || 'Admin').trim();
    const defaultPass = process.env.BOOTSTRAP_ADMIN_PASSWORD || 'admin123';
    const passwordHash = await hashPassword(defaultPass);
    await User.create({
      name: defaultName,
      username: 'admin',
      email: defaultEmail,
      designation: 'Admin',
      passwordHash,
      role: adminRole._id,
      mustChangePassword: false,
    });
  }
}

async function bootstrapAdmin({ name, email, password }) {
  email = normalizeEmail(email);
  if (!name?.trim() || !validEmail(email)) throw new Error('Set BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_EMAIL.');
  const passwordHash = await hashPassword(password);
  return mongoose.connection.transaction(async () => {
    await UserAdminLock.updateOne({ _id: 'account-changes' }, { $inc: { revision: 1 } });
    const role = await Role.findOne({ key: 'admin' });
    if (await User.exists({ active: true, role: role._id })) return false;
    await User.create({ name, email, passwordHash, role: role._id });
    return true;
  });
}

module.exports = { initializeAccess, bootstrapAdmin };
