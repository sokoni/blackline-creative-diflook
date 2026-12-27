import { resolveMx } from 'node:dns/promises';
import { validateEmailBasic } from '../src/utils/emailValidation.js';

const RECIPIENT_EMAIL = process.env.CONTACT_TO_EMAIL || 'contact@blackline-creative.com';

// In-memory rate-limit store (per warm serverless instance)
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS_PER_WINDOW = 5;
const MIN_COOLDOWN_MS = 20 * 1000; // 20 seconds between accepted submissions
const MIN_FORM_FILL_MS = 2000; // Reject bot submissions faster than 2 seconds
const MAX_RATE_MAP_SIZE = 2000;

const ipRequests = new Map();

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length > 0) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();

  if (ipRequests.size > MAX_RATE_MAP_SIZE) {
    for (const [key, entry] of ipRequests.entries()) {
      const recent = entry.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (recent.length === 0) {
        ipRequests.delete(key);
      } else {
        entry.timestamps = recent;
      }
    }
  }

  const entry = ipRequests.get(ip) || { timestamps: [], lastSuccessAt: 0 };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (entry.lastSuccessAt && now - entry.lastSuccessAt < MIN_COOLDOWN_MS) {
    const retryAfterSec = Math.ceil((MIN_COOLDOWN_MS - (now - entry.lastSuccessAt)) / 1000);
    return { allowed: false, retryAfterSec };
  }

  if (entry.timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = entry.timestamps[0];
    const retryAfterSec = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000);
    return { allowed: false, retryAfterSec };
  }

  entry.timestamps.push(now);
  ipRequests.set(ip, entry);
  return { allowed: true, entry };
}

/**
 * Verifies that the email domain has active MX records via live DNS lookup.
 */
async function verifyEmailDomain(domain) {
  let asciiDomain;
  try {
    asciiDomain = new URL(`http://${domain}`).hostname;
  } catch {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }

  try {
    const timeout = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('DNS_TIMEOUT')), 4000);
    });
    const mxRecords = await Promise.race([resolveMx(asciiDomain), timeout]);

    const hasValidMx =
      Array.isArray(mxRecords) &&
      mxRecords.some((record) => record && typeof record.exchange === 'string' && record.exchange.trim().length > 0);

    if (!hasValidMx) {
      return { valid: false, reason: 'This email domain cannot receive emails. Please check for typos.' };
    }

    return { valid: true };
  } catch (err) {
    if (err?.code === 'ENOTFOUND' || err?.code === 'ENODATA' || err?.code === 'EREFUSED') {
      return { valid: false, reason: 'This email domain does not appear to exist. Please check your email address.' };
    }
    return {
      valid: false,
      transient: true,
      reason: 'Could not verify your email domain right now. Please try again in a moment.',
    };
  }
}

function sanitizeHeaderText(value) {
  return String(value).replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendViaResend({ name, email, company, message }) {
  const fromEmail = process.env.CONTACT_FROM_EMAIL || 'BlackLine Creative <onboarding@resend.dev>';
  const safeName = sanitizeHeaderText(name);
  const safeCompany = sanitizeHeaderText(company || 'N/A');

  const textBody = [
    'New Service Inquiry — BlackLine Creative',
    '',
    `Name: ${safeName}`,
    `Email: ${email}`,
    `Company: ${safeCompany}`,
    '',
    'Message:',
    message,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #111; line-height: 1.6; max-width: 600px;">
      <h2 style="margin-bottom: 16px;">New Service Inquiry</h2>
      <p><strong>Name:</strong> ${escapeHtml(safeName)}</p>
      <p><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
      <p><strong>Company:</strong> ${escapeHtml(safeCompany)}</p>
      <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 20px 0;" />
      <p><strong>Message:</strong></p>
      <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
    </div>
  `;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [RECIPIENT_EMAIL],
      reply_to: email,
      subject: `New BlackLine Creative Service Inquiry — ${safeName}`,
      text: textBody,
      html: htmlBody,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Resend API error (${response.status}): ${errText}`);
  }
}

async function sendViaFormSubmit({ name, email, company, message }, req) {
  const safeName = sanitizeHeaderText(name);
  const origin = req.headers.origin || (req.headers.host ? `https://${req.headers.host}` : 'https://blackline-creative.com');
  const referer = req.headers.referer || `${origin}/contact`;

  const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(RECIPIENT_EMAIL)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Origin: origin,
      Referer: referer,
    },
    body: JSON.stringify({
      _subject: `New BlackLine Creative Service Inquiry — ${safeName}`,
      _replyto: email,
      name: safeName,
      email,
      company: sanitizeHeaderText(company || 'N/A'),
      message,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || (data.success !== true && data.success !== 'true')) {
    throw new Error(data.message || `FormSubmit failed (${response.status})`);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid JSON payload.' });
    }
  }

  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'Invalid request body.' });
  }

  const {
    name = '',
    email = '',
    company = '',
    message = '',
    website = '',
    formLoadedAt,
  } = body;

  // Honeypot trap: silently accept so bots don't retry with different payloads
  if (typeof website === 'string' && website.trim().length > 0) {
    return res.status(200).json({ ok: true, message: "Thanks for reaching out. We'll be in touch soon." });
  }

  // Per-IP rate limiting to mitigate flooding / DDoS
  const clientIp = getClientIp(req);
  const rateCheck = checkRateLimit(clientIp);
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    return res.status(429).json({
      ok: false,
      error: `Too many requests. Please wait ${rateCheck.retryAfterSec} seconds before trying again.`,
    });
  }

  // Reject automated instant submissions
  const loadedTimestamp = Number(formLoadedAt);
  if (!Number.isFinite(loadedTimestamp) || Date.now() - loadedTimestamp < MIN_FORM_FILL_MS) {
    return res.status(400).json({
      ok: false,
      error: 'Please take a moment to complete the form before submitting.',
    });
  }

  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanCompany = typeof company === 'string' ? company.trim() : '';
  const cleanMessage = typeof message === 'string' ? message.trim() : '';

  if (!cleanName || !cleanEmail || !cleanMessage) {
    return res.status(400).json({ ok: false, error: 'Please fill in all required fields.' });
  }

  if (cleanName.length > 100 || cleanCompany.length > 150 || cleanMessage.length > 3000) {
    return res.status(400).json({ ok: false, error: 'One or more fields exceed the maximum allowed length.' });
  }

  if (cleanMessage.length < 5) {
    return res.status(400).json({ ok: false, error: 'Please include a brief message about how we can help.' });
  }

  const emailCheck = validateEmailBasic(cleanEmail);
  if (!emailCheck.valid) {
    return res.status(400).json({ ok: false, error: emailCheck.reason });
  }

  const domainCheck = await verifyEmailDomain(emailCheck.domain);
  if (!domainCheck.valid) {
    return res.status(domainCheck.transient ? 503 : 400).json({
      ok: false,
      error: domainCheck.reason,
    });
  }

  try {
    const payload = {
      name: cleanName,
      email: emailCheck.email,
      company: cleanCompany,
      message: cleanMessage,
    };

    if (process.env.RESEND_API_KEY) {
      await sendViaResend(payload);
    } else {
      await sendViaFormSubmit(payload, req);
    }

    rateCheck.entry.lastSuccessAt = Date.now();

    return res.status(200).json({
      ok: true,
      message: "Thanks for reaching out. We'll be in touch soon.",
    });
  } catch (err) {
    console.error('Contact form delivery error:', err);
    return res.status(502).json({
      ok: false,
      error: 'Unable to send your message right now. Please email contact@blackline-creative.com directly.',
    });
  }
}
