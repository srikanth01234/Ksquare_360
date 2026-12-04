const mongoose = require('mongoose');
const { defaults } = require('../auth/permissions');

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  scope: { type: String, enum: ['all', 'assigned'], required: true },
  permissions: [{ type: String }],
}, { timestamps: true });
schema.statics.seedDefaults = function () {
  return this.bulkWrite(defaults.map(role => ({
    updateOne: { filter: { key: role.key }, update: { $setOnInsert: role }, upsert: true },
  })));
};
require('../auth/recordPolicy')(schema, { entity: 'Role' });

module.exports = mongoose.model('Role', schema);
