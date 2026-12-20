export interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEndpointUrl(endpoint: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error('Invalid contact form endpoint URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Contact form endpoint must use http or https protocol');
  }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('Contact form endpoint must use https in production');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Contact form endpoint must not contain embedded credentials');
  }
  return parsed;
}

function validateContactFormData(data: ContactFormData): ContactFormData {
  if (!data || typeof data !== 'object') {
    throw new Error('Contact form data is required');
  }
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  const subject = typeof data.subject === 'string' ? data.subject.trim() : '';
  const message = typeof data.message === 'string' ? data.message.trim() : '';

  if (!name) throw new Error('Contact form name is required');
  if (!email || !EMAIL_REGEX.test(email)) throw new Error('Contact form email is invalid');
  if (!subject) throw new Error('Contact form subject is required');
  if (!message) throw new Error('Contact form message is required');

  return { name, email, subject, message };
}

export async function sendContactForm(endpoint: string, data: ContactFormData): Promise<void> {
  const validatedUrl = validateEndpointUrl(endpoint);
  const sanitized = validateContactFormData(data);

  const response = await fetch(validatedUrl.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ ...sanitized, _replyto: sanitized.email }),
    signal: AbortSignal.timeout(10_000),
  });

  try {
    if (!response.ok) {
      throw new Error(`Contact form provider returned HTTP ${response.status}`);
    }
  } finally {
    await response.body?.cancel?.().catch(() => {});
  }
}
