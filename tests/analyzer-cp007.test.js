/* CP-007 — unit test paywall/laporan Pro (js/analyzer.js), lingkungan Node murni.
 * Cakupan: trackEvent whitelist & anti-PII, validasi email, startMidtransCheckout,
 * activateLicenseCode, buildProReportHtml (root & nested), escaping HTML.
 */
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const analyzer = require('../js/analyzer.js');

const SIX_EVENTS = ['formasi_searched', 'checklist_completed', 'tryout_finished',
  'teaser_started', 'checkout_clicked', 'license_activated'];

function withFetch(mock, fn) {
  const orig = global.fetch;
  global.fetch = mock;
  return Promise.resolve(fn()).finally(() => { global.fetch = orig; });
}

describe('CP-007 analyzer: trackEvent', () => {
  it('menolak nama event di luar whitelist', () => {
    expect(analyzer.trackEvent('page_view', {})).toBeNull();
    expect(analyzer.trackEvent('document_text_uploaded', {})).toBeNull();
  });

  it('menerima seluruh 6 event wajib CP-007', () => {
    for (const name of SIX_EVENTS) {
      const evt = analyzer.trackEvent(name, { source: 'test' });
      expect(evt && evt.name).toBe(name);
    }
    expect(analyzer.TRACK_EVENT_NAMES).toEqual(SIX_EVENTS);
  });

  it('membuang properti di luar whitelist', () => {
    const evt = analyzer.trackEvent('checkout_clicked', {
      email: 'budi@email.com', nik: '3204010101880001',
      letterText: 'x'.repeat(200), source: 'paywall', item_count: 5
    });
    expect(evt).toBeTruthy();
    expect(evt.props).not.toHaveProperty('email');
    expect(evt.props).not.toHaveProperty('nik');
    expect(evt.props).not.toHaveProperty('letterText');
    expect(evt.props.source).toBe('paywall');
    expect(evt.props.item_count).toBe(5);
    expect(analyzer.TRACK_PROP_WHITELIST).toEqual(['source', 'valid', 'total_questions', 'duration_seconds', 'item_count']);
  });

  it('membuang nilai string ber-PII (email/NIK/kode lisensi)', () => {
    const e1 = analyzer.trackEvent('formasi_searched', { source: 'budi@email.com' });
    expect(e1.props).not.toHaveProperty('source');
    const e2 = analyzer.trackEvent('formasi_searched', { source: '3204010101880001' });
    expect(e2.props).not.toHaveProperty('source');
    const e3 = analyzer.trackEvent('license_activated', { source: 'CP-AB12-CD34' });
    expect(e3.props).not.toHaveProperty('source');
  });
});

describe('CP-007 analyzer: EMAIL_RE', () => {
  it('validasi format email', () => {
    expect(analyzer.EMAIL_RE.test('budi.santoso@gmail.com')).toBe(true);
    expect(analyzer.EMAIL_RE.test('a+b@sub.domain.co.id')).toBe(true);
    expect(analyzer.EMAIL_RE.test('tanpa-at')).toBe(false);
    expect(analyzer.EMAIL_RE.test('a@')).toBe(false);
    expect(analyzer.EMAIL_RE.test('@domain.com')).toBe(false);
    expect(analyzer.EMAIL_RE.test('a @domain.com')).toBe(false);
  });
});

describe('CP-007 analyzer: startMidtransCheckout', () => {
  it('email invalid -> false tanpa fetch', async () => {
    let called = 0;
    await withFetch(() => { called++; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); }, async () => {
      const r = await analyzer.startMidtransCheckout('bukan-email');
      expect(r).toBe(false);
      expect(called).toBe(0);
    });
  });

  it('email valid -> POST /api/cp/checkout + snap.pay(token)', async () => {
    let captured = null;
    const snapPayArgs = [];
    const origWin = global.window;
    global.window = { snap: { pay: (tk) => snapPayArgs.push(tk) } };
    try {
      await withFetch((url, opts) => {
        captured = { url, opts: JSON.parse(opts.body) };
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, snapToken: 'SNAP-TK-1', redirectUrl: 'https://snap.example/pay' }) });
      }, async () => {
        const r = await analyzer.startMidtransCheckout('budi@email.com');
        expect(r).toBe(true);
        expect(captured.url).toBe('https://api.cvkita.id/api/cp/checkout');
        expect(captured.opts).toEqual({ email: 'budi@email.com' });
        expect(snapPayArgs).toEqual(['SNAP-TK-1']);
      });
    } finally { global.window = origWin; }
  });

  it('response gagal (HTTP 500) -> false', async () => {
    await withFetch(() => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) }), async () => {
      expect(await analyzer.startMidtransCheckout('budi@email.com')).toBe(false);
    });
  });
});

describe('CP-007 analyzer: activateLicenseCode', () => {
  it('format salah -> valid:false tanpa fetch', async () => {
    let called = 0;
    await withFetch(() => { called++; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); }, async () => {
      expect(await analyzer.activateLicenseCode('SALAH123')).toEqual({ valid: false, quota: 0 });
      expect(called).toBe(0);
    });
  });

  it('kode valid -> GET license-status + localStorage cp_license_code_v1 tersimpan', async () => {
    let capturedUrl = null;
    const store = {};
    global.localStorage = {
      setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] || null, removeItem: (k) => { delete store[k]; }
    };
    try {
      await withFetch((url) => { capturedUrl = url; return Promise.resolve({ ok: true, json: () => Promise.resolve({ valid: true, quota: 5 }) }); }, async () => {
        const r = await analyzer.activateLicenseCode('cp-ab12-cd34');
        expect(r).toEqual({ valid: true, quota: 5 });
        expect(capturedUrl).toContain('/api/cp/license-status?code=CP-AB12-CD34');
        expect(store.cp_license_code_v1).toBe('CP-AB12-CD34');
      });
    } finally { delete global.localStorage; }
  });

  it('server invalid (404) -> valid:false, localStorage tak tersentuh', async () => {
    let capturedUrl = null;
    const store = {};
    global.localStorage = {
      setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] || null, removeItem: (k) => { delete store[k]; }
    };
    try {
      await withFetch((url) => { capturedUrl = url; return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ valid: false, quota: 0 }) }); }, async () => {
        const r = await analyzer.activateLicenseCode('CP-ZZ99-YY88');
        expect(r.valid).toBe(false);
        expect(capturedUrl).toContain('license-status');
        expect(store).not.toHaveProperty('cp_license_code_v1');
      });
    } finally { delete global.localStorage; }
  });
});

describe('CP-007 analyzer: buildProReportHtml', () => {
  const FULL = {
    readinessScore: 72, riskLevel: 'PERLU_PERBAIKAN', summary: 'Ringkasan singkat.',
    tmsRedFlags: [{ title: 'Surat Lamaran', detail: 'Format non standar' }],
    letterDrafts: { suratLamaran: 'Dengan hormat,', suratPernyataan: 'Saya yang bertanda tangan,' },
    skdStrategy: {
      focusSubtests: [{ subtest: 'TIU', note: 'Latihan verbal 30 mnt/hari' }],
      weeklyPlan: [{ week: 1, focus: 'TWK' }],
      passingGradeNotes: 'Ambang umum TWK 65/TIU 80/TKP 166'
    },
    preSubmitChecklist: ['NIK sinkron Dukcapil']
  };

  it('field level root (fallback) dirender lengkap + tombol salin/cetak', () => {
    const html = analyzer.buildProReportHtml(FULL);
    expect(html).toContain('72');
    expect(html).toContain('PERLU_PERBAIKAN');
    expect(html).toContain('Ringkasan singkat.');
    expect(html).toContain('Surat Lamaran');
    expect(html).toContain('Dengan hormat,');
    expect(html).toContain('Saya yang bertanda tangan,');
    expect(html).toContain('TIU');
    expect(html).toContain('Minggu 1');
    expect(html).toContain('TWK 65/TIU 80/TKP 166');
    expect(html).toContain('NIK sinkron Dukcapil');
    expect(html).toContain('id="draft-surat-lamaran"');
    expect(html).toContain('id="draft-surat-pernyataan"');
    expect(html).toContain('id="btn-copy-surat-lamaran"');
    expect(html).toContain('id="btn-copy-surat-pernyataan"');
    expect(html).toContain('id="btn-print-report"');
    expect(html.toLowerCase()).toContain('disclaimer');
  });

  it('mendukung field bersarang di data.analysis', () => {
    const html = analyzer.buildProReportHtml({ analysis: { readinessScore: 45, riskLevel: 'RAWAN_TMS' }, disclaimer: 'Disclaimer uji.' });
    expect(html).toContain('45');
    expect(html).toContain('RAWAN_TMS');
    expect(html).toContain('Disclaimer uji.');
  });

  it('meng-escape HTML injection di teks AI', () => {
    const html = analyzer.buildProReportHtml({
      readinessScore: 10, riskLevel: 'AMAN', summary: '<script>alert(1)</script>',
      letterDrafts: { suratLamaran: '<img src=x onerror=alert(2)>', suratPernyataan: '' }
    });
    expect(html).not.toContain('<script>alert(1)');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });
});
