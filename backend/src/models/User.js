const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
  sites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Site' }],
  active: { type: Boolean, default: true },
  sessionVersion: { type: Number, default: 0 },
  photo: { type: Buffer, select: false },
  photoType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'] },
  mustChangePassword: { type: Boolean, default: true },
}, { timestamps: true });

require('../auth/recordPolicy')(schema, { entity: 'User' });

module.exports = mongoose.model('User', schema);
