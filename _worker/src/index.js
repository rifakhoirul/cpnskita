// Header worker untuk cpns.cvkita.id (GitHub Pages proxied):
// HTML => no-cache + must-revalidate; data/*.json => max-age=300.
// Ikon & manifest => passthrough dengan cache + content-type benar.
const ICON_TYPES = {
  '/favicon.ico': 'image/x-icon',
  '/favicon.svg': 'image/svg+xml',
  '/apple-touch-icon.png': 'image/png',
  '/icon-192.png': 'image/png',
  '/icon-512.png': 'image/png',
  '/icon-maskable-512.png': 'image/png',
  '/site.webmanifest': 'application/manifest+json',
};

export default {
  async fetch(request, env, ctx) {
    const res = await fetch(request, { cf: { cacheEverything: false, cacheTtl: 0 } });
    const url = new URL(request.url);
    const p = url.pathname;
    const type = res.headers.get('content-type') || '';

    // Ikon/manifest: 404 diteruskan apa adanya (diagnosis mudah), yang 200 dikoreksi.
    if (ICON_TYPES[p]) {
      const h = new Headers(res.headers);
      if (res.status === 200) {
        h.set('content-type', ICON_TYPES[p]);
        h.set('cache-control', p === '/site.webmanifest' ? 'public, max-age=3600' : 'public, max-age=86400');
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
      }
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    }

    let cc = null;
    if (type.includes('text/html') || p === '/' || p.endsWith('.html')) {
      cc = 'no-cache, must-revalidate';
    } else if (type.includes('application/json') && p.startsWith('/data/')) {
      cc = 'max-age=300, must-revalidate';
    }
    if (!cc) return res;
    const h = new Headers(res.headers);
    h.set('cache-control', cc);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};
