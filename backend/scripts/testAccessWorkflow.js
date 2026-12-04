const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');

const app = require('../src/server');
const { initializeAccess, bootstrapAdmin } = require('../src/auth/bootstrap');
const User = require('../src/models/User');
const Site = require('../src/models/Site');
const Role = require('../src/models/Role');

async function main() {
  const port = Number(process.env.KSQUARE_TEST_MONGO_PORT || 27191);
  const dbName = 'ksquare_access_test_' + Date.now();
  let server;
  try {
    await mongoose.connect('mongodb://127.0.0.1:' + port + '/', { dbName, serverSelectionTimeoutMS: 5000 });
    await initializeAccess();
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api';
    const access = (data = {}) => ({ method: 'POST', data });
    async function call(path, { method = 'GET', data, cookie, origin, expected = 200 } = {}) {
      const headers = {};
      if (cookie) headers.Cookie = cookie;
      if (origin) headers.Origin = origin;
      let body;
      if (data instanceof FormData) body = data;
      else if (data !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(data); }
      const response = await fetch(base + path, { method, headers, body });
      const type = response.headers.get('content-type');
      const payload = type?.includes('application/json') ? await response.json() : await response.arrayBuffer();
      assert.equal(response.status, expected, method + ' ' + path + ' ' + (payload.message || ''));
      return { payload, cookie: response.headers.get('set-cookie')?.split(';')[0], headers: response.headers };
    }
    const post = (path, data, cookie, expected = 200) => call(path, { ...access(data), cookie, expected });
    const get = (path, cookie, expected = 200) => call(path, { cookie, expected });
    const put = (path, data, cookie, expected = 200) => call(path, { method: 'PUT', data, cookie, expected });

    const temp = 'A test-only temporary password';
    const password = 'A test-only permanent password';
    const adminEmail = 'admin@example.test';
    assert.equal(await bootstrapAdmin({ name: 'Admin Tester', email: adminEmail, password: temp }), true);
    assert.equal(await bootstrapAdmin({ name: 'Repeat Setup', email: 'repeat@example.test', password: temp }), false);
    const adminRecord = await User.findOne({ email: adminEmail }).select('+passwordHash');
    assert.ok(adminRecord.passwordHash.startsWith('$argon2id$'));
    await get('/sites', undefined, 401);
    await get('/activity', undefined, 401);
    await get('/settings/users', undefined, 401);
    await get('/health');
    await call('/auth/login', { ...access({ email: adminEmail, password: temp }), origin: 'https://untrusted.example', expected: 403 });
    for (let attempt = 0; attempt < 8; attempt++) {
      await post('/auth/login', { email: 'unknown@example.test', password: 'incorrect' }, undefined, 401);
    }
    await post('/auth/login', { email: 'unknown@example.test', password: 'incorrect' }, undefined, 429);
    const login = (email, currentPassword) => post('/auth/login', { email, password: currentPassword });
    const temporary = await login(adminEmail, temp);
    assert.ok(temporary.cookie.includes('.'));
    assert.match(temporary.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(temporary.headers.get('set-cookie'), /SameSite=Lax/i);
    assert.ok(temporary.payload.data.mustChangePassword);
    assert.equal(temporary.payload.data.passwordHash, undefined);
    await get('/sites', temporary.cookie, 403);
    await post('/auth/password', { currentPassword: temp, newPassword: password }, temporary.cookie);
    await get('/auth/me', temporary.cookie, 401);
    const admin = (await login(adminEmail, password)).cookie;
    const adminExtra = (await login(adminEmail, password)).cookie;
    const badToken = adminExtra.slice(0, -3) + (adminExtra.endsWith('abc') ? 'def' : 'abc');
    await get('/auth/me', badToken, 401);
    await post('/auth/logout', {}, adminExtra);
    await get('/auth/me', adminExtra, 401);
    console.log('PASS Argon2id, JWT integrity, session cookies, login rate limit, and revoked sessions');

    const siteA = (await post('/sites', { name: 'Site A', code: 'AUDIT-A', client: 'Client A' }, admin, 201)).payload.data;
    const siteB = (await post('/sites', { name: 'Site B', code: 'AUDIT-B', client: 'Client B' }, admin, 201)).payload.data;
    assert.equal(siteA.performedBy.name, 'Admin Tester');
    const adminRole = await Role.findOne({ key: 'admin' });
    const staffRole = await Role.findOne({ key: 'site-staff' });
    const userData = { name: 'Site Staff Tester', email: 'staff@example.test', roleId: String(staffRole._id), siteIds: [siteA._id], password: temp };
    await put('/settings/users/' + adminRecord._id, { name: 'Admin Tester', email: adminEmail, roleId: String(adminRole._id), siteIds: [], active: false }, admin, 409);
    const account = (await post('/settings/users', userData, admin, 201)).payload.data;
    const { summary } = (await get('/settings/users', admin)).payload;
    assert.equal(summary.total, 2);
    assert.equal(summary.active, 2);
    assert.equal(summary.byRole.find(role => role.name === 'Site Staff').count, 1);
    const pixels = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGU8AAAAASUVORK5CYII=', 'base64');
    const photo = new FormData();
    photo.append('photo', new Blob([pixels], { type: 'image/png' }), 'test.png');
    const profile = (await put('/settings/users/' + account._id + '/photo', photo, admin)).payload.data;
    assert.ok(profile.photoUrl.startsWith('/api/auth/avatars/'));
    const avatar = await get('/auth/avatars/' + account._id, admin);
    assert.equal(avatar.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(avatar.payload), pixels);
    await get('/auth/avatars/' + account._id, undefined, 401);

    const staffTemp = (await login(account.email, temp)).cookie;
    await post('/auth/password', { currentPassword: temp, newPassword: password }, staffTemp);
    const staff = (await login(account.email, password)).cookie;
    assert.deepEqual((await get('/sites', staff)).payload.data.map(site => site._id), [siteA._id]);
    await get('/sites/' + siteB._id, staff, 404);
    await get('/reports/financial-overview', staff, 403);
    const update = { siteId: siteA._id, title: 'Audit work', description: 'Recorded on the assigned site', progress: 35 };
    const audited = (await post('/daily-updates', { ...update, performedBy: { name: 'Forged' } }, staff, 201)).payload.data;
    assert.equal(audited.performedBy.name, account.name);
    await post('/daily-updates', { ...update, siteId: siteB._id }, staff, 404);
    await post('/expenses', { siteId: siteA._id }, staff, 403);
    await post('/settings/users', userData, staff, 403);
    await get('/activity?entity=DailyUpdate&recordId=' + audited._id, staff);
    console.log('PASS user counts, protected avatars, site assignment, permissions, and verified actor');

    const material = (await post('/master/materials', { name: 'Audit Sand', category: 'Sand', unit: 'Kg', initialStock: 10, performedBy: { name: 'Forged' } }, admin, 201)).payload.data;
    const materialId = material.material?._id || material._id;
    assert.equal((await get('/master/materials/' + materialId, staff)).payload.data.performedBy.name, 'Admin Tester');
    const expense = (await post('/expenses', { siteId: siteA._id, category: 'Materials', description: 'Audit expense', amount: 30, paymentStatus: 'Paid', logDailyActivity: true }, admin, 201)).payload.data;
    assert.equal(expense.performedBy.name, 'Admin Tester');
    const payments = (await get('/payments?siteId=' + siteA._id, admin)).payload.data;
    assert.equal(payments.find(payment => payment.expense === expense._id).performedBy.name, 'Admin Tester');
    const siteUpdates = (await get('/daily-updates?siteId=' + siteA._id, admin)).payload.data;
    assert.equal(siteUpdates.find(update => update.expense === expense._id).performedBy.name, 'Admin Tester');
    const managerRole = (await post('/settings/roles', { name: 'Test manager', scope: 'assigned', permissions: ['sites:view', 'sites:edit'] }, admin, 201)).payload.data;
    const manager = (await post('/settings/users', { ...userData, email: 'manager@example.test', name: 'Manager Tester', roleId: managerRole._id }, admin, 201)).payload.data;
    const managerTemp = (await login(manager.email, temp)).cookie;
    await post('/auth/password', { currentPassword: temp, newPassword: password }, managerTemp);
    const managerSession = (await login(manager.email, password)).cookie;
    await put('/sites/' + siteA._id, { name: 'Site A Updated' }, managerSession);
    const record = (await get('/sites/' + siteA._id, admin)).payload.data;
    assert.equal(record.createdBy.name, 'Admin Tester');
    assert.equal(record.performedBy.name, 'Manager Tester');
    assert.deepEqual((await get('/activity?entity=Site&recordId=' + siteA._id, admin)).payload.data.map(event => event.action), ['edited', 'created']);
    await put('/settings/roles/' + managerRole._id, { name: 'Test manager', scope: 'assigned', permissions: ['sites:view'] }, admin);
    await put('/sites/' + siteA._id, { name: 'Blocked edit' }, managerSession, 403);
    await call('/expenses/' + expense._id, { method: 'DELETE', cookie: admin });
    assert.ok((await get('/activity?entity=Expense&recordId=' + expense._id, admin)).payload.data.some(event => event.action === 'deleted'));
    assert.ok((await get('/activity?entity=Payment&recordId=' + payments[0]._id, admin)).payload.data.some(event => event.action === 'deleted'));
    console.log('PASS material attribution, linked financial actions, creator history, deletion audit, and immediate role changes');

    await put('/settings/users/' + account._id, { ...userData, active: false }, admin);
    await get('/auth/me', staff, 401);
    await post('/auth/login', { email: account.email, password }, undefined, 401);
    await post('/settings/users/' + manager._id + '/reset-password', { password: temp }, admin);
    await get('/auth/me', managerSession, 401);
    assert.equal((await login(manager.email, temp)).payload.data.mustChangePassword, true);
    assert.equal(await Site.countDocuments(), 2);
    console.log('PASS account deactivation and password reset invalidate active sessions');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
