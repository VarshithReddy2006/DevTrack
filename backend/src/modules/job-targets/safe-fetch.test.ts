import { describe, expect, it, vi } from 'vitest';
import {
  isBlockedAddress,
  isBlockedHostname,
  safeFetch,
  SafeFetchError,
  type RawResponse,
  type SafeFetchDeps,
} from './safeFetch.js';

const ok = (body = 'job text'): RawResponse => ({ status: 200, headers: { 'content-type': 'text/plain' }, body: Buffer.from(body) });
const redirect = (to: string): RawResponse => ({ status: 302, headers: { location: to }, body: Buffer.alloc(0) });

function deps(table: Record<string, string[]>, responses: Record<string, RawResponse>): SafeFetchDeps & { request: ReturnType<typeof vi.fn> } {
  return {
    resolve: async (h: string) => table[h] ?? [],
    request: vi.fn(async ({ url }: { url: URL }) => responses[url.toString()] ?? ok()),
  } as unknown as SafeFetchDeps & { request: ReturnType<typeof vi.fn> };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return e instanceof SafeFetchError ? e.code : `other:${(e as Error).message}`;
  }
  return 'none';
}

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1', '127.255.255.254', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '169.254.169.254', '0.0.0.0', '100.64.0.1', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1',
    '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:169.254.169.254', '::ffff:a9fe:a9fe', '::10.0.0.1',
    '64:ff9b::7f00:1', '2002:7f00:1::1', 'not-an-ip',
  ])('blocks %s', (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '172.15.255.255', '172.32.0.1', '192.169.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])(
    'allows %s',
    (ip) => {
      expect(isBlockedAddress(ip)).toBe(false);
    },
  );
});

describe('isBlockedAddress: special-purpose IPv6 prefixes', () => {
  // Every row: [address, why it must be blocked]. Boundaries sit on the first/last
  // address of each prefix so an off-by-one mask shows up immediately.
  it.each([
    // RFC 8215 local-use NAT64 64:ff9b:1::/48 (blocked whole, even with a public embedded v4)
    ['64:ff9b:1::127.0.0.1', 'local NAT64 embedding loopback'],
    ['64:ff9b:1::8.8.8.8', 'local NAT64 embedding a public v4'],
    ['64:ff9b:1::', 'local NAT64 first address'],
    ['64:ff9b:1:ffff:ffff:ffff:ffff:ffff', 'local NAT64 last address'],
    ['64:ff9b:1:0:0:0:a00:1', 'local NAT64 expanded form'],
    // Teredo 2001:0000::/32
    ['2001::1', 'Teredo short form'],
    ['2001:0:4136:e378:8000:63bf:3fff:fdd2', 'Teredo documented example'],
    ['2001:0000::', 'Teredo first address'],
    ['2001:0:ffff:ffff:ffff:ffff:ffff:ffff', 'Teredo last address'],
    // Deprecated site-local fec0::/10 (fec0 through feff)
    ['fec0::1', 'site-local'],
    ['fec0::', 'site-local first address'],
    ['feff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'site-local last address'],
    ['fed0::1', 'site-local mid range'],
    // Discard-only 100::/64
    ['100::1', 'discard-only'],
    ['100::', 'discard-only first address'],
    ['100::ffff:ffff:ffff:ffff', 'discard-only last address'],
    ['0100:0000:0000:0000:dead:beef:0:1', 'discard-only fully expanded'],
  ])('blocks %s (%s)', (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each([
    // Neighbours just outside each prefix must stay reachable
    ['64:ff9b:2::1', 'one /48 above local NAT64'],
    ['64:ff9a:1::1', 'one group below the NAT64 block'],
    ['2001:1::1', 'one /32 above Teredo'],
    ['2001:4860:4860::8888', 'public Google DNS under 2001::'],
    ['2000:ffff::1', 'just below 2001::'],
    ['fe7f::1', 'below the link-local block'],
    ['100:0:0:1::1', 'one /64 above discard-only'],
    ['101::1', 'above 100::/64'],
    ['2606:4700:4700::1111', 'public Cloudflare'],
  ])('does not over-block %s (%s)', (ip) => {
    expect(isBlockedAddress(ip)).toBe(false);
  });

  it('keeps fe80::/10 and fec0::/10 as separate, adjacent blocks', () => {
    expect(isBlockedAddress('febf:ffff::1')).toBe(true); // last link-local group
    expect(isBlockedAddress('fec0::1')).toBe(true); // first site-local group
  });

  it('keeps the existing well-known NAT64 behaviour intact', () => {
    expect(isBlockedAddress('64:ff9b::7f00:1')).toBe(true);
    expect(isBlockedAddress('64:ff9b::808:808')).toBe(false);
  });

  it('refuses URLs whose literal host is one of the new ranges before any request', async () => {
    const d = deps({}, {});
    for (const url of ['http://[64:ff9b:1::7f00:1]/', 'http://[2001::1]/', 'http://[fec0::1]/', 'http://[100::1]/']) {
      expect(await codeOf(safeFetch(url, {}, d))).toBe('BLOCKED_ADDRESS');
    }
    expect(d.request).not.toHaveBeenCalled();
  });

  it('refuses a public name resolving to one of the new ranges', async () => {
    const d = deps({ 'teredo.example': ['2001:0:4136:e378:8000:63bf:3fff:fdd2'], 'mix.example': ['93.184.216.34', 'fec0::5'] }, {});
    expect(await codeOf(safeFetch('https://teredo.example/', {}, d))).toBe('BLOCKED_ADDRESS');
    expect(await codeOf(safeFetch('https://mix.example/', {}, d))).toBe('BLOCKED_ADDRESS');
    expect(d.request).not.toHaveBeenCalled();
  });
});

describe('isBlockedHostname', () => {
  it('blocks local names and metadata hosts', () => {
    for (const h of ['localhost', 'LOCALHOST.', 'app.localhost', 'db.internal', 'printer.local', 'metadata.google.internal']) {
      expect(isBlockedHostname(h)).toBe(true);
    }
    expect(isBlockedHostname('boards.greenhouse.io')).toBe(false);
  });
});

describe('safeFetch', () => {
  it('returns manual redirects without contacting the redirected host', async () => {
    const d = deps({ 'a.example': ['93.184.216.34'] }, { 'https://a.example/': redirect('http://localhost/') });
    const response = await safeFetch('https://a.example/', { followRedirects: false }, d);
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('http://localhost/');
    expect(d.request).toHaveBeenCalledOnce();
  });

  it('bounds a stuck DNS lookup and never opens a socket when it later resolves', async () => {
    let resolve!: (addresses: string[]) => void;
    const d = { resolve: () => new Promise<string[]>(done => { resolve = done; }), request: vi.fn(async () => ok()) };
    await expect(safeFetch('https://a.example/', { timeoutMs: 15 }, d)).rejects.toMatchObject({ code: 'TIMEOUT' });
    resolve(['93.184.216.34']);
    await new Promise(done => setImmediate(done));
    expect(d.request).not.toHaveBeenCalled();
  });

  it('propagates cancellation to the transport and rejects pre-aborted work', async () => {
    const controller = new AbortController();
    const d = deps({ 'a.example': ['93.184.216.34'] }, {});
    controller.abort(new Error('cancelled render'));
    await expect(safeFetch('https://a.example/', { signal: controller.signal }, d)).rejects.toThrow('cancelled render');
    expect(d.request).not.toHaveBeenCalled();
    const running = new AbortController();
    d.request.mockImplementation(async ({ signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      running.abort(new Error('cancel pending I/O'));
    }));
    await expect(safeFetch('https://a.example/', { signal: running.signal }, d)).rejects.toThrow('cancel pending I/O');
  });
  it('does not lose a cancellation fired synchronously while starting DNS', async () => {
    const controller = new AbortController();
    const request = vi.fn(async () => ok());
    const resolve = () => {
      controller.abort(new Error('cancel DNS'));
      return new Promise<string[]>(() => {});
    };
    await expect(safeFetch('https://a.example/', { signal: controller.signal }, { resolve, request })).rejects.toThrow('cancel DNS');
    expect(request).not.toHaveBeenCalled();
  });

  it('fetches a public page', async () => {
    const d = deps({ 'jobs.example.com': ['93.184.216.34'] }, {});
    const res = await safeFetch('https://jobs.example.com/p/1', {}, d);
    expect(res.status).toBe(200);
    expect(res.body.toString()).toBe('job text');
    expect(d.request.mock.calls[0][0].ip).toBe('93.184.216.34');
  });

  it('blocks cloud metadata, loopback and private literals without any request', async () => {
    const d = deps({}, {});
    for (const url of ['http://169.254.169.254/latest/meta-data/', 'http://127.0.0.1:27017/', 'http://[::1]/', 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://[::ffff:127.0.0.1]/']) {
      expect(await codeOf(safeFetch(url, {}, d))).toBe('BLOCKED_ADDRESS');
    }
    expect(d.request).not.toHaveBeenCalled();
  });

  it('blocks localhost and internal hostnames before resolving', async () => {
    const d = deps({ localhost: ['93.184.216.34'] }, {});
    expect(await codeOf(safeFetch('http://localhost/admin', {}, d))).toBe('BLOCKED_HOST');
    expect(await codeOf(safeFetch('http://redis.internal:6379/', {}, d))).toBe('BLOCKED_HOST');
  });

  it('blocks a public name that resolves to a private address (rebinding, mixed answers)', async () => {
    const d = deps({ 'evil.example': ['93.184.216.34', '10.0.0.8'], 'meta.example': ['169.254.169.254'] }, {});
    expect(await codeOf(safeFetch('https://evil.example/', {}, d))).toBe('BLOCKED_ADDRESS');
    expect(await codeOf(safeFetch('https://meta.example/', {}, d))).toBe('BLOCKED_ADDRESS');
    expect(d.request).not.toHaveBeenCalled();
  });

  it('rejects other protocols, credentials and junk', async () => {
    const d = deps({}, {});
    expect(await codeOf(safeFetch('file:///etc/passwd', {}, d))).toBe('BLOCKED_PROTOCOL');
    expect(await codeOf(safeFetch('gopher://example.com/', {}, d))).toBe('BLOCKED_PROTOCOL');
    expect(await codeOf(safeFetch('https://user:pw@example.com/', {}, d))).toBe('INVALID_URL');
    expect(await codeOf(safeFetch('not a url', {}, d))).toBe('INVALID_URL');
  });

  it('follows a public redirect and re-validates it', async () => {
    const d = deps(
      { 'a.example': ['93.184.216.34'], 'b.example': ['93.184.216.35'] },
      { 'https://a.example/old': redirect('https://b.example/new'), 'https://b.example/new': ok('moved') },
    );
    const res = await safeFetch('https://a.example/old', {}, d);
    expect(res.body.toString()).toBe('moved');
    expect(res.url).toBe('https://b.example/new');
  });

  it('rejects a redirect to an internal address', async () => {
    const d = deps(
      { 'a.example': ['93.184.216.34'] },
      { 'https://a.example/go': redirect('http://169.254.169.254/latest/meta-data/') },
    );
    expect(await codeOf(safeFetch('https://a.example/go', {}, d))).toBe('BLOCKED_ADDRESS');
    expect(d.request).toHaveBeenCalledTimes(1);
  });

  it('rejects a redirect to a non-http protocol and a relative redirect to localhost', async () => {
    const d = deps(
      { 'a.example': ['93.184.216.34'] },
      { 'https://a.example/f': redirect('file:///etc/passwd'), 'https://a.example/l': redirect('http://localhost/x') },
    );
    expect(await codeOf(safeFetch('https://a.example/f', {}, d))).toBe('BLOCKED_PROTOCOL');
    expect(await codeOf(safeFetch('https://a.example/l', {}, d))).toBe('BLOCKED_HOST');
  });

  it('stops after three redirects', async () => {
    const responses: Record<string, RawResponse> = {};
    for (let i = 0; i < 6; i++) responses[`https://a.example/${i}`] = redirect(`https://a.example/${i + 1}`);
    const d = deps({ 'a.example': ['93.184.216.34'] }, responses);
    expect(await codeOf(safeFetch('https://a.example/0', {}, d))).toBe('TOO_MANY_REDIRECTS');
    expect(d.request).toHaveBeenCalledTimes(4);
  });

  it('allows exactly three redirects', async () => {
    const responses: Record<string, RawResponse> = {
      'https://a.example/0': redirect('/1'),
      'https://a.example/1': redirect('/2'),
      'https://a.example/2': redirect('/3'),
      'https://a.example/3': ok('end'),
    };
    const d = deps({ 'a.example': ['93.184.216.34'] }, responses);
    expect((await safeFetch('https://a.example/0', {}, d)).body.toString()).toBe('end');
  });

  it('passes the size and time caps to the transport', async () => {
    const d = deps({ 'a.example': ['93.184.216.34'] }, {});
    await safeFetch('https://a.example/', {}, d);
    const call = d.request.mock.calls[0][0];
    expect(call.maxBytes).toBe(2 * 1024 * 1024);
    expect(call.timeoutMs).toBeLessThanOrEqual(10_000);
  });

  it('surfaces an oversized response from the transport', async () => {
    const d: SafeFetchDeps = {
      resolve: async () => ['93.184.216.34'],
      request: async () => {
        throw new SafeFetchError('RESPONSE_TOO_LARGE', 'too big');
      },
    };
    expect(await codeOf(safeFetch('https://a.example/', {}, d))).toBe('RESPONSE_TOO_LARGE');
  });
});
