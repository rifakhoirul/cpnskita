// Header worker untuk cpns.cvkita.id (GitHub Pages proxied):
// HTML => no-cache + must-revalidate; data/*.json => max-age=300.
export default {
  async fetch(request, env, ctx) {
    const res = await fetch(request, { cf: { cacheEverything: false, cacheTtl: 0 } });
    const url = new URL(request.url);
    const p = url.pathname;
    const type = res.headers.get('content-type') || '';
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
