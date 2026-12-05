function userData(user) {
  const { _id, name, username, email, phone, designation, bio, active, sites, role, photoType, mustChangePassword, updatedAt } = user;
  return {
    _id, name, username: username || '', email, phone: phone || '', designation: designation || '', bio: bio || '', active, sites, mustChangePassword,
    role: role && { _id: role._id, key: role.key, name: role.name, scope: role.scope, permissions: role.permissions },
    photoUrl: photoType ? '/api/auth/avatars/' + _id + '?v=' + updatedAt?.getTime() : '',
  };
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { userData, normalizeEmail, validEmail };
