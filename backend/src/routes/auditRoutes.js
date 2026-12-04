const express = require('express');
const { isObjectIdOrHexString } = require('mongoose');
const AuditEvent = require('../models/AuditEvent');
const { can } = require('../auth/permissions');
const { asyncRoute, httpError } = require('../auth/http');

const router = express.Router();
const entities = {
  Site: 'sites', Expense: 'expenses', Payment: 'payments', DailyUpdate: 'dailyUpdates', Invoice: 'invoices',
  MaterialMaster: 'materials', GodownStock: 'godown', StockMovement: 'godown', Labour: 'labour',
  LabourAttendance: 'labour', Client: 'clients', Employee: 'employees', DropdownConfig: 'dropdowns',
  User: 'users', Role: 'roles',
};

router.get('/', asyncRoute(async (req, res) => {
  const { entity, recordId } = req.query;
  const scopes = Object.keys(entities).filter(key => can(req.user, entities[key] + ':view'));
  if (entity && (typeof entity !== 'string' || !scopes.includes(entity))) throw httpError(403, 'You cannot view this activity.');
  if (recordId && !isObjectIdOrHexString(recordId)) throw httpError(400, 'Invalid record reference.');
  const query = { entity: entity || { $in: scopes } };
  if (recordId) query.recordId = recordId;
  if (req.user.role.scope === 'assigned') query.$or = [{ site: { $in: req.user.sites } }, { entity: { $in: ['MaterialMaster', 'DropdownConfig'] } }];
  const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page, 10) || 1));
  const rows = await AuditEvent.find(query).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 50).limit(51).lean();
  res.json({ success: true, data: rows.slice(0, 50), hasMore: rows.length > 50 });
}));

module.exports = router;
