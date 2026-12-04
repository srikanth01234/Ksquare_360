const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  entity: { type: String, required: true },
  recordId: { type: String, required: true },
  label: { type: String },
  site: { type: mongoose.Schema.Types.ObjectId },
  action: { type: String, enum: ['created', 'edited', 'deleted'], required: true },
  actor: {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
  },
}, { timestamps: { createdAt: true, updatedAt: false } });

schema.index({ entity: 1, recordId: 1, createdAt: -1 });
schema.index({ createdAt: -1, _id: -1 });

module.exports = mongoose.model('AuditEvent', schema);
