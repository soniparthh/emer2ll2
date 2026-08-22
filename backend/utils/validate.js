// Global text validation & sanitization per spec Part 3 / sections 54-56.

const HTML_RE = /<[^>]*>/;
const SCRIPT_RE = /(<script|javascript:|onerror=|onload=)/i;
const SQLI_RE = /(\b(select|insert|update|delete|drop|union|--)\b.*\b(from|into|table|where)\b)|(;\s*drop)|(\bor\b\s+1=1)/i;

function sanitizeText(v) {
  if (v === null || v === undefined) return v;
  let s = String(v);
  s = s.normalize('NFC');
  s = s.replace(/\s+/g, ' ').trim(); // collapse repeated spaces + trim
  return s;
}

function isUnsafe(v) {
  if (v === null || v === undefined) return false;
  const s = String(v);
  return HTML_RE.test(s) || SCRIPT_RE.test(s) || SQLI_RE.test(s);
}

function titleCase(s) {
  return sanitizeText(s)
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

// ---- field validators (return null if valid, else message) ----
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z][a-z0-9._]{3,24}$/;
const PASSWORD_SPECIAL = /[!@#$%^&*()_\-+=?/.,]/;

function validateEmail(email) {
  if (!email) return 'Email is required';
  if (!EMAIL_RE.test(email)) return 'Invalid email';
  return null;
}
function validateUsername(u) {
  if (!u) return 'Username is required';
  if (!USERNAME_RE.test(u)) return 'Invalid username (4-25 chars, lowercase, start with a letter, letters/numbers/._ only)';
  return null;
}
function validatePhone(p) {
  if (!p) return 'Phone is required';
  if (!/^\d{10}$/.test(p)) return 'Invalid phone (exactly 10 digits)';
  return null;
}
function validatePassword(pw) {
  if (!pw) return 'Password is required';
  if (pw.length < 8 || pw.length > 64) return 'Password must be 8-64 characters';
  if (!/[A-Z]/.test(pw)) return 'Password needs an uppercase letter';
  if (!/[a-z]/.test(pw)) return 'Password needs a lowercase letter';
  if (!/[0-9]/.test(pw)) return 'Password needs a number';
  if (!PASSWORD_SPECIAL.test(pw)) return 'Password needs a special character (!@#$%^&*()_-+=?/.,)';
  return null;
}
function validateFullName(n) {
  const s = sanitizeText(n);
  if (!s) return 'Full name is required';
  if (s.length < 2 || s.length > 100) return 'Full name must be 2-100 characters';
  if (!/^[A-Za-z '\u00C0-\u017F]+$/.test(s)) return 'Full name may contain letters, spaces and apostrophes only';
  return null;
}
function validateUrl(u, mustBeLinkedin = false) {
  if (!u) return null;
  try {
    const url = new URL(u);
    if (!/^https?:$/.test(url.protocol)) return 'Invalid URL';
    if (mustBeLinkedin && !/linkedin\.com/i.test(url.hostname)) return 'Invalid LinkedIn URL';
    return null;
  } catch { return 'Invalid URL'; }
}

// professional identifiers
function validateCIN(v) { return /^[A-Z0-9]{21}$/.test(v) ? null : 'CIN must be 21 uppercase letters/digits'; }
function validateLLPIN(v) { return /^[A-Z0-9-]{3,20}$/.test(v) ? null : 'LLPIN must be uppercase letters/digits/hyphens'; }
function validateGSTIN(v) { return /^[A-Z0-9]{15}$/.test(v) ? null : 'GSTIN must be 15 uppercase letters/digits'; }
function validateIdentifier(type, v) {
  if (type === 'CIN') return validateCIN(v);
  if (type === 'LLPIN') return validateLLPIN(v);
  if (type === 'GSTIN') return validateGSTIN(v);
  return 'Invalid identifier type';
}

module.exports = {
  sanitizeText, isUnsafe, titleCase,
  validateEmail, validateUsername, validatePhone, validatePassword, validateFullName, validateUrl,
  validateCIN, validateLLPIN, validateGSTIN, validateIdentifier,
};
