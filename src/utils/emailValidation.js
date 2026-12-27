const BLOCKED_TLDS = new Set([
  'local',
  'localhost',
  'test',
  'example',
  'invalid',
  'internal',
  'arpa',
]);

const DISPOSABLE_OR_FAKE_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'testing.com',
  'invalid.com',
  'domain.com',
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.org',
  'guerrillamail.net',
  'sharklasers.com',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'maildrop.cc',
  'burnermail.io',
  'mohmal.com',
  'emailondeck.com',
]);

/**
 * Validates email format and checks against reserved or disposable domains.
 * Returns { valid: true, email, domain } or { valid: false, reason }.
 */
export function validateEmailBasic(rawEmail) {
  if (typeof rawEmail !== 'string') {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const email = rawEmail.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);

  if (local.length > 64 || domain.length < 3 || domain.length > 253) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..') || domain.includes('..')) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const emailRegex =
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  if (!emailRegex.test(email)) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/i.test(tld) || BLOCKED_TLDS.has(tld)) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  if (DISPOSABLE_OR_FAKE_DOMAINS.has(domain)) {
    return { valid: false, reason: 'Please use a permanent, real email address.' };
  }

  return { valid: true, email, domain };
}
