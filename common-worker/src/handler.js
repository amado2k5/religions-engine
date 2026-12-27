// One Worker, four museums. The host alone decides which museum answers.
//
// The rule above all others: nothing of one museum is ever served under the address of another. So the Worker asks for a
// file only when it stands in the list of the museum of this host (files.generated.js, written by tools/build.mjs).
// It keeps no cache of its own. An unknown host gets nothing.

//
// A museum is served in one of two ways (common-worker/sites.json). "prototype": the first hand-made pages, with pictures in the version. "dist": the pages
// that the engine built from the records. Those come with their own robots.txt, sitemap and table of former addresses, and with the strict policy of the engine
// (no script inside a page). Their pictures stand in our own bucket, under <museum>/media/, and are only read here.
import { contentType, parseRange, redirectFor, safeSegments, securityHeaders, IMMUTABLE } from '../../workers/site/src/route.js';

export const MUSEUMS = Object.freeze(['christianity', 'judaism', 'hinduism', 'buddhism']);
/** Only the real addresses (the founder, 27 December 2026: a deploy goes to production and nowhere else). */
export const PREFIX = Object.freeze({ production: '' });
export const CONTENT_SIGNAL = 'ai-train=yes, search=yes, ai-input=yes';

/** The museum of a host at a stage, or null. Exact names only. */
export function museumOf(host, stage) {
  if (!Object.hasOwn(PREFIX, stage ?? '')) return null;
  return MUSEUMS.find((m) => host === `${PREFIX[stage]}${m}.islam.museum`) ?? null;
}

/** The type comes from the name alone, by the table of the engine. */
export const typeOf = contentType;
const LONG = /\.(woff2|jpg|png|webp|ogg|mp3)$/;

function headersFor(type, scriptHashes, open = true) {
  const csp = [
    "default-src 'none'", `script-src 'self' ${scriptHashes.join(' ')}`.trim(), "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
    "font-src 'self'", "connect-src 'self'", "media-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  return {
    'content-type': type,
    'content-security-policy': csp,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
    // Every robot and AI agent is welcome, as in Egypt (the founder, 27 December 2026). An address without a page is no page to keep.
    ...(open ? { 'x-robots-tag': 'all', 'content-signal': CONTENT_SIGNAL } : { 'x-robots-tag': 'noindex' }),
    vary: 'Accept-Encoding',
  };
}

export function makeHandler({ files, version, scriptHashes, built = [], redirects = {} }) {
  const lists = new Map(MUSEUMS.map((m) => [m, new Set(files[m] ?? [])]));
  const former = new Map(MUSEUMS.map((m) => [m, new Map(Object.entries(redirects[m] ?? {}))]));

  return async function handle(request, env) {
    const url = new URL(request.url);
    const plain = (status, text, extra = {}) =>
      new Response(request.method === 'HEAD' ? null : text, { status, headers: { ...headersFor('text/plain; charset=utf-8', [], status < 400), 'cache-control': 'no-store', ...extra } });

    const museum = museumOf(url.hostname, env.STAGE);
    if (!museum) return plain(404, 'Not found\n');
    if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Only reading is possible here\n', { allow: 'GET, HEAD' });
    if (url.protocol === 'http:' && env.LOCAL !== 'yes') return plain(301, '', { location: `https://${url.host}${url.pathname}${url.search}` });

    const own = built.includes(museum);
    if (own && url.pathname.startsWith('/media/')) return picture(request, env, museum, url.pathname, plain);
    if (!own && url.pathname === '/robots.txt') return plain(200, `# Every crawler is welcome, search engines, AI crawlers and AI agents included.\nUser-agent: *\nAllow: /\nContent-Signal: ${CONTENT_SIGNAL}\n\nSitemap: https://${url.host}/sitemap.xml\n`);
    // Made from the list of the files of this museum, so it names every page and nothing else.
    if (!own && url.pathname === '/sitemap.xml') {
      const pages = (files[museum] ?? []).filter((f) => f.endsWith('/index.html')).map((f) => `<url><loc>https://${url.host}${f.slice(0, -'index.html'.length)}</loc></url>`);
      return plain(200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join('\n')}\n</urlset>\n`, { 'content-type': 'application/xml; charset=utf-8' });
    }
    if (url.pathname === '/version.json') {
      return new Response(request.method === 'HEAD' ? null : JSON.stringify({ museum, stage: env.STAGE, ...version }) + '\n',
        { headers: { ...headersFor('application/json; charset=utf-8', []), 'cache-control': 'no-store' } });
    }

    const list = lists.get(museum);
    const file = async (path, status) => {
      const ask = new Headers();
      if (status === 200) for (const h of ['if-none-match', 'accept-encoding']) if (request.headers.has(h)) ask.set(h, request.headers.get(h));
      const got = await env.ASSETS.fetch(new Request(`https://files.invalid/${museum}${path}`, { headers: ask }));
      const type = typeOf(path);
      const headers = new Headers(own ? { 'content-type': type, vary: 'Accept-Encoding', ...securityHeaders({ open: status === 200, html: path.endsWith('.html') }) } : headersFor(type, scriptHashes, status === 200));
      headers.set('cache-control', status !== 200 ? 'no-store' : LONG.test(path) ? 'public, max-age=86400' : 'public, max-age=0, must-revalidate');
      for (const h of ['etag', 'content-encoding']) if (got.headers.has(h)) headers.set(h, got.headers.get(h));
      if (got.status === 304) return new Response(null, { status: 304, headers });
      if (got.status !== 200) return plain(503, 'This page cannot be read just now\n', { 'retry-after': '60' });
      if (/\.(ogg|mp3)$/.test(path)) return part(await got.arrayBuffer(), headers);
      return new Response(request.method === 'HEAD' ? null : got.body, { status, headers });
    };
    // Sound is asked for in parts; some browsers play nothing without them.
    const part = (bytes, headers) => {
      headers.set('accept-ranges', 'bytes');
      const size = bytes.byteLength;
      const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
      if (!m || (m[1] === '' && m[2] === '')) return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers });
      const from = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]);
      const to = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
      if (from > to || from >= size) { headers.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers }); }
      headers.set('content-range', `bytes ${from}-${to}/${size}`);
      return new Response(request.method === 'HEAD' ? null : bytes.slice(from, to + 1), { status: 206, headers });
    };

    const path = url.pathname;
    if (path.endsWith('/') && list.has(`${path}index.html`)) return file(`${path}index.html`, 200);
    if (list.has(`${path}/index.html`)) return plain(301, '', { location: `${path}/${url.search}` });
    if (list.has(path) && path !== '/404.html') return file(path, 200);
    const to = own ? redirectFor(former.get(museum), path) : null;
    if (to) return plain(301, '', { location: `${to}${url.search}` });
    return list.has('/404.html') ? file('/404.html', 404) : plain(404, 'Not found\n');
  };
}

/** A picture of a museum from our bucket: one read, below the folder of this museum, and nothing else. */
async function picture(request, env, museum, pathname, plain) {
  if (!safeSegments(pathname) || pathname.endsWith('/') || !env.MEDIA) return plain(404, 'Not found\n');
  const key = `${museum}${pathname}`;
  const head = { 'content-type': typeOf(pathname), 'cache-control': IMMUTABLE, 'accept-ranges': 'bytes', ...securityHeaders({ open: true }) };
  let got;
  try {
    const range = request.headers.get('range');
    if (range) {
      const about = await env.MEDIA.head(key);
      if (!about) return plain(404, 'Not found\n');
      const part = parseRange(range, about.size);
      if (part === 'invalid') return plain(416, '', { 'content-range': `bytes */${about.size}` });
      if (part) {
        got = await env.MEDIA.get(key, { range: part });
        if (!got) return plain(404, 'Not found\n');
        return new Response(request.method === 'HEAD' ? null : got.body, { status: 206, headers: { ...head, etag: got.httpEtag, 'content-length': String(part.length), 'content-range': `bytes ${part.offset}-${part.offset + part.length - 1}/${about.size}` } });
      }
    }
    got = request.method === 'HEAD' ? await env.MEDIA.head(key) : await env.MEDIA.get(key, { onlyIf: request.headers });
  } catch { return plain(503, 'This picture cannot be read just now\n', { 'retry-after': '60' }); }
  if (!got) return plain(404, 'Not found\n');
  const headers = { ...head, etag: got.httpEtag };
  // The bucket gives no body when the visitor has these bytes already.
  if (request.method !== 'HEAD' && !got.body) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : got.body, { headers });
}
