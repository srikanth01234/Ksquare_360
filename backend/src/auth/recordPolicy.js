const mongoose = require('mongoose');
const context = require('./requestContext');
const AuditEvent = require('../models/AuditEvent');
const { httpError } = require('./http');

const actorSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String,
}, { _id: false });

function scopeQuery(query, field) {
  const user = context.getStore()?.user;
  if (field && user?.role.scope === 'assigned') query.and([{ [field]: { $in: user.sites } }]);
}

function auditRecord(store, entity, field, doc, action) {
  const recordId = String(doc._id);
  const key = entity + ':' + recordId;
  if (action === 'edited' && store.history.has(key + ':created')) return null;
  const eventKey = key + ':' + action;
  if (store.history.has(eventKey)) return null;
  store.history.add(eventKey);
  return {
    entity, recordId, action, site: field ? doc[field]?._id || doc[field] : undefined,
    label: String(doc.name || doc.description || doc.title || doc.partyName || doc.code || doc.key || recordId).slice(0, 160),
    actor: { userId: store.user._id, name: store.user.name },
  };
}

module.exports = function recordPolicy(schema, { entity, siteField } = {}) {
  schema.add({ createdBy: actorSchema, performedBy: actorSchema });

  schema.pre(['find', 'findOne', 'countDocuments', 'findOneAndUpdate', 'findOneAndDelete', 'deleteMany', 'deleteOne'], function () {
    scopeQuery(this, siteField);
  });

  schema.pre('save', function () {
    const store = context.getStore();
    if (!store) return;
    if (siteField && store.user.role.scope === 'assigned' &&
        !store.user.sites.some(id => String(id) === String(this[siteField]?._id || this[siteField]))) {
      throw httpError(403, 'This record belongs to a site you cannot access.');
    }
    this.$locals.auditAction = this.isNew ? 'created' : this.isModified() ? 'edited' : null;
    if (!this.$locals.auditAction) return;
    if (this.isNew) this.createdBy = { userId: store.user._id, name: store.user.name };
    this.performedBy = { userId: store.user._id, name: store.user.name };
  });

  schema.post('save', async function (doc) {
    const store = context.getStore();
    if (!store || !doc.$locals.auditAction) return;
    const event = auditRecord(store, entity, siteField, doc, doc.$locals.auditAction);
    if (event) await AuditEvent.create(event);
  });

  schema.pre('findOneAndUpdate', function () {
    const store = context.getStore();
    if (!store) return;
    const update = this.getUpdate();
    const stamp = { userId: store.user._id, name: store.user.name };
    update.$set = { ...update.$set, performedBy: stamp };
    if (this.getOptions().upsert) update.$setOnInsert = { ...update.$setOnInsert, createdBy: stamp };
    this.setUpdate(update);
    this.setOptions({ new: true, includeResultMetadata: Boolean(this.getOptions().upsert) });
  });

  schema.post('findOneAndUpdate', async function (result) {
    const store = context.getStore();
    if (!store || !result) return;
    const metadata = this.getOptions().includeResultMetadata;
    const doc = metadata ? result.value : result;
    if (!doc) return;
    const event = auditRecord(store, entity, siteField, doc, metadata && result.lastErrorObject?.upserted ? 'created' : 'edited');
    if (event) await AuditEvent.create(event);
  });

  schema.post('findOneAndDelete', async function (doc) {
    const store = context.getStore();
    if (!store || !doc) return;
    const event = auditRecord(store, entity, siteField, doc, 'deleted');
    if (event) await AuditEvent.create(event);
  });

  schema.pre(['deleteMany', 'deleteOne'], async function () {
    if (!context.getStore()) return;
    const query = this.model.find(this.getFilter()).lean();
    this.deletedAuditRows = await (this.op === 'deleteOne' ? query.limit(1) : query);
  });

  schema.post(['deleteMany', 'deleteOne'], async function () {
    const store = context.getStore();
    if (!store || !this.deletedAuditRows?.length) return;
    const events = this.deletedAuditRows.map(doc => auditRecord(store, entity, siteField, doc, 'deleted')).filter(Boolean);
    if (events.length) await AuditEvent.insertMany(events);
  });
};
