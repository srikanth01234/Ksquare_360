function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

module.exports = { httpError, asyncRoute };
