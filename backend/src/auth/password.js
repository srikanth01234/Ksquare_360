const argon2 = require('argon2');
const { httpError } = require('./http');

function validPassword(password) {
  return typeof password === 'string' && Buffer.byteLength(password) >= 6 && Buffer.byteLength(password) <= 256;
}

function hashPassword(password) {
  if (!validPassword(password)) throw httpError(400, 'Use a password between 6 and 256 characters.');
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

module.exports = { hashPassword, verifyPassword: argon2.verify };
