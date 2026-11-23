// All enum/dropdown data + prefix mapping from the LegalLens spec.

const STATE_BAR_COUNCILS = [
  { name: 'Andhra Pradesh', prefix: 'AP' },
  { name: 'Assam, Nagaland, Mizoram, Arunachal Pradesh & Sikkim', prefix: 'ASN' },
  { name: 'Bihar', prefix: 'BR' },
  { name: 'Chhattisgarh', prefix: 'CG' },
  { name: 'Delhi', prefix: 'D' },
  { name: 'Goa', prefix: 'GOA' },
  { name: 'Gujarat', prefix: 'GJ' },
  { name: 'Haryana', prefix: 'HR' },
  { name: 'Himachal Pradesh', prefix: 'HP' },
  { name: 'Jammu & Kashmir & Ladakh', prefix: 'JK' },
  { name: 'Jharkhand', prefix: 'JH' },
  { name: 'Karnataka', prefix: 'KAR' },
  { name: 'Kerala', prefix: 'KL' },
  { name: 'Madhya Pradesh', prefix: 'MP' },
  { name: 'Maharashtra & Goa', prefix: 'MAH' },
  { name: 'Manipur', prefix: 'MN' },
  { name: 'Odisha', prefix: 'OR' },
  { name: 'Punjab & Haryana', prefix: 'PH' },
  { name: 'Rajasthan', prefix: 'RJ' },
  { name: 'Tamil Nadu & Puducherry', prefix: 'TN' },
  { name: 'Telangana', prefix: 'TS' },
  { name: 'Uttar Pradesh', prefix: 'UP' },
  { name: 'Uttarakhand', prefix: 'UK' },
  { name: 'West Bengal', prefix: 'WB' },
];

const GENDERS = ['Male', 'Female', 'Non-Binary', 'Prefer Not To Say'];
const LANGUAGES = ['English', 'Hindi', 'Marathi', 'Gujarati', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Punjabi', 'Bengali', 'Urdu', 'Other'];
const STUDENT_COURSES = ['BA LLB', 'BBA LLB', 'BCom LLB', 'BSc LLB', 'LLB', 'LLM', 'PhD', 'Diploma', 'Other'];
const STUDENT_YEARS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Completed'];
const PRACTICE_STATUS = ['Practicing', 'Non-Practicing', 'Senior Advocate', 'Other'];
const PRACTICE_AREAS = ['Civil', 'Criminal', 'Corporate', 'Constitutional', 'Family', 'Property', 'Tax', 'Labour', 'IP', 'Cyber', 'Consumer', 'Banking', 'Arbitration', 'Environmental', 'Human Rights', 'International', 'Medical', 'Insurance', 'Service', 'Education', 'Election', 'Other'];
const COURTS = ['District Court', 'Sessions Court', 'High Court', 'Supreme Court', 'Tribunals', 'Consumer Commission', 'Family Court', 'Other'];
const ORG_TYPES = ['Law Firm', 'LLP', 'Private Limited Company', 'Public Limited Company', 'Partnership Firm', 'Sole Proprietorship', 'Legal Consultancy', 'NGO/Trust', 'Government Legal Body', 'Other'];
const IDENTIFIER_TYPES = ['CIN', 'LLPIN', 'GSTIN'];
const IDENTITIES = ['general_public', 'law_student', 'lawyer', 'organization'];
const IDENTITY_LABELS = {
  general_public: 'General Public',
  law_student: 'Law Student',
  lawyer: 'Lawyer',
  organization: 'Law Firm / Organization',
};
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
const ACCESS_TYPES = ['free_open', 'restricted'];

function prefixForBarCouncil(name) {
  const found = STATE_BAR_COUNCILS.find((c) => c.name === name);
  return found ? found.prefix : null;
}

module.exports = {
  STATE_BAR_COUNCILS, GENDERS, LANGUAGES, STUDENT_COURSES, STUDENT_YEARS,
  PRACTICE_STATUS, PRACTICE_AREAS, COURTS, ORG_TYPES, IDENTIFIER_TYPES,
  IDENTITIES, IDENTITY_LABELS, DIFFICULTIES, ACCESS_TYPES, prefixForBarCouncil,
};
