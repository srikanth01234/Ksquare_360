const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AuthSession = require('../models/AuthSession');
const context = require('./requestContext');
const { can } = require('./permissions');
const { httpError, asyncRoute } = require('./http');

const lifetime = 60 * 60;
const issuer = 'ksquare-360';
const audience = 'ksquare-workspace';
const cookieName = 'ksquare_session';

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || Buffer.byteLength(value) < 32) throw new Error('JWT_SECRET must contain at least 32 bytes.');
  return value;
}

function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER), sameSite: 'lax', path: '/' };
}

function clearSession(res) {
  res.clearCookie(cookieName, cookieOptions());
}

async function issueSession(user, res) {
  const signingKey = secret();
  const session = await AuthSession.create({ user: user._id, expiresAt: new Date(Date.now() + lifetime * 1000) });
  const token = jwt.sign({ version: user.sessionVersion }, signingKey, {
    algorithm: 'HS256', issuer, audience, subject: String(user._id), jwtid: String(session._id), expiresIn: lifetime,
  });
  res.cookie(cookieName, token, { ...cookieOptions(), maxAge: lifetime * 1000 });
  return token;
}

const authenticate = asyncRoute(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookie = (req.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='));
  const rawToken = bearerToken || (cookie ? cookie.slice(cookieName.length + 1) : '');
  if (!rawToken) throw httpError(401, 'Sign in to continue.');
  let claims;
  const signingKey = secret();
  try {
    claims = jwt.verify(rawToken, signingKey, { algorithms: ['HS256'], issuer, audience });
  } catch {
    throw httpError(401, 'Your session has expired. Sign in again.');
  }

  const session = await AuthSession.findOne({ _id: claims.jti, user: claims.sub, expiresAt: { $gt: new Date() } });
  const user = session && await User.findOne({ _id: claims.sub, active: true, sessionVersion: claims.version }).populate('role');
  if (!user?.role) throw httpError(401, 'Your session has ended. Sign in again.');
  req.user = user;
  req.authSession = session;
  context.run({ user, history: new Set() }, next);
});

function requireWorkspace(req, res, next) {
  return req.user.mustChangePassword ? next(httpError(403, 'Change your temporary password to continue.')) : next();
}

function authorize(module, overrides = {}) {
  return (req, res, next) => {
    const override = overrides[req.method];
    const action = (typeof override === 'function' ? override(req) : override) || { GET: 'view', HEAD: 'view', POST: 'create', PUT: 'edit', PATCH: 'edit', DELETE: 'delete' }[req.method];
    return action && can(req.user, module + ':' + action)
      ? next()
      : next(httpError(403, 'You do not have permission for this action.'));
  };
}

function guardOrigin(allowed) {
  const isAllowed = typeof allowed === 'function'
    ? allowed
    : (origin) => Array.isArray(allowed) && allowed.includes(origin);
  return (req, res, next) => {
    const origin = req.get('origin');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && !isAllowed(origin)) {
      return next(httpError(403, 'This request origin is not allowed.'));
    }
    return next();
  };
}

module.exports = { secret, issueSession, clearSession, authenticate, requireWorkspace, authorize, guardOrigin };
