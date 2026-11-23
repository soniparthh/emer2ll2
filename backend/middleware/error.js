const { fail } = require('../utils/response');

function notFound(req, res) {
  return fail(res, 404, 'Not found');
}

function errorHandler(err, req, res, next) { // eslint-disable-line
  console.error('[error]', err.message);
  if (err && err.message && /File too large/i.test(err.message)) {
    return fail(res, 400, 'File too large (max 20MB)');
  }
  return fail(res, 500, 'Server error');
}

module.exports = { notFound, errorHandler };
