const { ok } = require('../utils/response');
const C = require('../utils/constants');

function meta(req, res) {
  return ok(res, {
    identities: C.IDENTITIES.map((k) => ({ value: k, label: C.IDENTITY_LABELS[k] })),
    genders: C.GENDERS,
    languages: C.LANGUAGES,
    student_courses: C.STUDENT_COURSES,
    student_years: C.STUDENT_YEARS,
    state_bar_councils: C.STATE_BAR_COUNCILS,
    practice_status: C.PRACTICE_STATUS,
    practice_areas: C.PRACTICE_AREAS,
    courts: C.COURTS,
    org_types: C.ORG_TYPES,
    identifier_types: C.IDENTIFIER_TYPES,
    difficulties: C.DIFFICULTIES,
    access_types: C.ACCESS_TYPES,
  });
}

module.exports = { meta };
