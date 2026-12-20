import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendContactForm } from '../../../modules/contact/contact.service';

describe('sendContactForm', () => {
  const validData = {
    name: ' Alice ',
    email: ' alice@example.com ',
    subject: ' Feedback ',
    message: ' Great platform! ',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('rejects invalid URLs, non-http/https protocols, and credentialed URLs without calling fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendContactForm('not-a-url', validData)).rejects.toThrow('Invalid contact form endpoint URL');
    await expect(sendContactForm('file:///etc/passwd', validData)).rejects.toThrow('http or https');
    await expect(sendContactForm('https://user:pass@example.com/hook', validData)).rejects.toThrow('embedded credentials');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('enforces HTTPS in production while allowing HTTP outside production', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: { cancel: vi.fn().mockResolvedValue(undefined) },
    });
    vi.stubGlobal('fetch', fetchMock);

    vi.stubEnv('NODE_ENV', 'production');
    await expect(sendContactForm('http://example.com/hook', validData)).rejects.toThrow('https in production');
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(sendContactForm('https://example.com/hook', validData)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.stubEnv('NODE_ENV', 'development');
    await expect(sendContactForm('http://localhost:4000/hook', validData)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid or empty ContactFormData fields', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendContactForm('https://example.com/hook', { ...validData, name: '   ' })).rejects.toThrow('name is required');
    await expect(sendContactForm('https://example.com/hook', { ...validData, email: 'bad-email' })).rejects.toThrow('email is invalid');
    await expect(sendContactForm('https://example.com/hook', { ...validData, subject: '' })).rejects.toThrow('subject is required');
    await expect(sendContactForm('https://example.com/hook', { ...validData, message: '' })).rejects.toThrow('message is required');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts sanitized payload and cancels response body on both ok and error responses', async () => {
    const cancelOk = vi.fn().mockResolvedValue(undefined);
    const cancelErr = vi.fn().mockResolvedValue(undefined);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, body: { cancel: cancelOk } })
      .mockResolvedValueOnce({ ok: false, status: 502, body: { cancel: cancelErr } });
    vi.stubGlobal('fetch', fetchMock);

    await sendContactForm('https://example.com/hook', validData);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.com/hook',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Alice',
          email: 'alice@example.com',
          subject: 'Feedback',
          message: 'Great platform!',
          _replyto: 'alice@example.com',
        }),
      })
    );
    expect(cancelOk).toHaveBeenCalledTimes(1);

    await expect(sendContactForm('https://example.com/hook', validData)).rejects.toThrow('HTTP 502');
    expect(cancelErr).toHaveBeenCalledTimes(1);
  });
});
