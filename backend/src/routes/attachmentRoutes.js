const express = require('express');
const path = require('node:path');
const Expense = require('../models/Expense');
const Payment = require('../models/Payment');
const DailyUpdate = require('../models/DailyUpdate');
const Labour = require('../models/Labour');
const { can } = require('../auth/permissions');
const { asyncRoute, httpError } = require('../auth/http');

const router = express.Router();
const owners = [
  [Expense, 'expenses:view', 'receiptUrl'],
  [Payment, 'payments:view', 'receiptUrl'],
  [DailyUpdate, 'dailyUpdates:view', 'photos'],
  [Labour, 'labour:view', 'photoUrl'],
];

router.get('/receipts/:file', asyncRoute(async (req, res) => {
  const { file } = req.params;
  if (!/^receipt-\d+-\d+\.(jpe?g|png|webp|pdf)$/i.test(file)) throw httpError(404, 'Attachment not found.');
  const pathInRecord = '/uploads/receipts/' + file;
  const visible = await Promise.all(owners.map(([Model, permission, field]) =>
    can(req.user, permission) && Model.exists({ [field]: pathInRecord })));
  if (!visible.some(Boolean)) throw httpError(404, 'Attachment not found.');
  res.set('Cache-Control', 'private, no-store').set('X-Content-Type-Options', 'nosniff');
  res.sendFile(file, { root: path.join(__dirname, '../../uploads/receipts') });
}));

module.exports = router;
