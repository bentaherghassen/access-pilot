const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COMMON_PASSWORDS = new Set([
  'password',
  'password123',
  'password1234',
  'passw0rd1234',
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  '123456789012',
  'qwerty',
  'qwerty123',
  'qwerty123456',
  'qwertyuiop',
  'qwertyuiop12',
  'admin123',
  'admin1234',
  'administrator',
  'welcome123',
  'welcome1234',
  'letmein123',
  'letmein1234',
  'changeme123',
  'changeme1234',
  'iloveyou123',
  'iloveyou1234',
  'accesspilot',
  'accesspilot1',
  'accesspilot123',
  'abc123456789',
  'monkey123456',
  'dragon123456',
  'baseball1234',
  'football1234',
  'sunshine1234',
  'princess1234',
]);

const COMMON_BASE_WORDS = new Set([
  'password',
  'passw0rd',
  'qwerty',
  'admin',
  'welcome',
  'letmein',
  'changeme',
  'accesspilot',
  'test',
  'demo',
  'user',
]);

export function validateEmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address.';
  return null;
}

export function isCommonPassword(value, { email = '', fullName = '' } = {}) {
  const lower = String(value || '')
    .trim()
    .toLowerCase();
  if (!lower) return false;
  if (COMMON_PASSWORDS.has(lower)) return true;

  const strippedBase = lower.replace(/[\d!@#$%^&*._-]+$/g, '');
  if (strippedBase && (COMMON_PASSWORDS.has(strippedBase) || COMMON_BASE_WORDS.has(strippedBase))) {
    return true;
  }

  if (/(.)\1{4,}/.test(lower)) {
    return true;
  }

  if (
    lower.length >= 6 &&
    ('01234567890123456789'.includes(lower) ||
      '98765432109876543210'.includes(lower) ||
      'abcdefghijklmnopqrstuvwxyz'.includes(lower) ||
      'qwertyuiopasdfghjklzxcvbnm'.includes(lower))
  ) {
    return true;
  }

  const emailLocal = String(email || '')
    .trim()
    .toLowerCase()
    .split('@')[0];
  if (emailLocal && emailLocal.length >= 4 && lower.includes(emailLocal)) {
    return true;
  }

  const nameTokens = String(fullName || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length >= 4);
  if (nameTokens.some((token) => lower.includes(token))) {
    return true;
  }

  return false;
}

export function getPasswordRuleChecks(value, context = {}) {
  const str = String(value || '');
  const hasContent = str.length > 0;
  const common = hasContent && isCommonPassword(str, context);

  return [
    {
      id: 'length',
      label: 'Minimum 12 characters',
      passed: str.length >= 12 && str.length <= 128,
    },
    {
      id: 'letter',
      label: 'At least one letter (A–Z, a–z)',
      passed: /[a-zA-Z]/.test(str),
    },
    {
      id: 'digit',
      label: 'At least one number (0–9)',
      passed: /\d/.test(str),
    },
    {
      id: 'common',
      label: 'Avoid common or predictable passwords',
      passed: hasContent && !common,
    },
  ];
}

export function validatePasswordStrength(value, context = {}) {
  const str = String(value || '');
  if (str.length < 12) return 'Password must be at least 12 characters long.';
  if (str.length > 128) return 'Password must be at most 128 characters long.';
  if (!/[a-zA-Z]/.test(str) || !/\d/.test(str)) {
    return 'Password must contain at least one letter and one digit.';
  }
  if (isCommonPassword(str, context)) {
    return 'Avoid common or predictable passwords. Choose a stronger passphrase.';
  }
  return null;
}

export function validateSlug(value) {
  const trimmed = String(value || '')
    .trim()
    .toLowerCase();
  if (!trimmed) return null;
  if (trimmed.length < 2 || trimmed.length > 100) {
    return 'Slug must be between 2 and 100 characters.';
  }
  if (!SLUG_REGEX.test(trimmed)) {
    return 'Slug may contain only lowercase letters, numbers, and single hyphens.';
  }
  return null;
}

export function validateHttpUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length < 10 || trimmed.length > 2048) {
    return 'Provide a full http:// or https:// URL between 10 and 2048 characters.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Only http and https URLs are supported.';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return 'Provide a valid public domain name.';
    }
  } catch {
    return 'Enter a valid http:// or https:// URL.';
  }
  return null;
}
