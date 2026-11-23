const { fail } = require('../utils/response');

function requireIdentity(...identities) {
  return (req, res, next) => {
    if (!req.profile || !identities.includes(req.profile.identity)) {
      return fail(res, 403, 'Not authorized for this role');
    }
    next();
  };
}

function requireSuperadmin(req, res, next) {
  if (!req.profile || !req.profile.is_superadmin) return fail(res, 403, 'SuperAdmin access required');
  next();
}

function requireInstructor(req, res, next) {
  if (!req.profile || !(req.profile.is_instructor && req.profile.instructor_status === 'approved')) {
    return fail(res, 403, 'Approved instructor access required');
  }
  next();
}

module.exports = { requireIdentity, requireSuperadmin, requireInstructor };
