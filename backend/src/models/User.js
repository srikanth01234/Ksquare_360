const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  username: { type: String, trim: true, lowercase: true, maxlength: 50, unique: true, sparse: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, default: '', maxlength: 30 },
  designation: { type: String, trim: true, default: '', maxlength: 80 },
  bio: { type: String, trim: true, default: '', maxlength: 300 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
  sites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Site' }],
  active: { type: Boolean, default: true },
  sessionVersion: { type: Number, default: 0 },
  photo: { type: Buffer, select: false },
  photoType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'] },
  mustChangePassword: { type: Boolean, default: false },
}, { timestamps: true });

require('../auth/recordPolicy')(schema, { entity: 'User' });

module.exports = mongoose.model('User', schema);
