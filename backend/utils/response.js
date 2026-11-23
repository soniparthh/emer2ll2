function ok(res, data = null, message = 'Success', code = 200) {
  return res.status(code).json({ status: 'success', message, data });
}
function created(res, data = null, message = 'Created') {
  return res.status(201).json({ status: 'success', message, data });
}
function fail(res, code, message, error = null) {
  return res.status(code).json({ status: 'error', message, error: error || message });
}
module.exports = { ok, created, fail };
