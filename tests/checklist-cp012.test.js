/* CP-012 — unit test pemetaan kelompok checklist + kompatibilitas storage.
 * Lingkungan Node murni; js/checklist.js di-require seperti analyzer.js.
 * BATAS KERAS: key & isi item HARUS sama dengan checklist beranda lama.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const app = require('../js/app.js');
const chk = require('../js/checklist.js');

/* Stub localStorage minimal untuk menguji progres lama terbaca di halaman baru */
function installStorage(initial) {
  const store = Object.assign({}, initial);
  globalThis.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  return store;
}

describe('CP-012 checklist: key & data tidak berubah', () => {
  it('memakai key localStorage yang sama dengan checklist beranda', () => {
    expect(chk.STORAGE_KEY).toBe('cp_checklist_v1');
    expect(app.CHECKLIST_STORAGE_KEY).toBe('cp_checklist_v1');
  });

  it('8 item & teksnya identik dengan app.js', () => {
    expect(chk.ITEMS).toHaveLength(8);
    expect(Array.from(chk.ITEMS)).toEqual(Array.from(app.CHECKLIST_ITEMS));
  });
});

describe('CP-012 checklist: pemetaan kelompok', () => {
  it('semua 8 item masuk tepat satu kelompok, tanpa duplikat/terlewat', () => {
    const seen = [];
    chk.GROUPS.forEach((g) => seen.push(...g.items));
    expect(seen.slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(seen).size).toBe(8);
  });

  it('4 kelompok dengan judul & ukuran sesuai isi item', () => {
    expect(chk.GROUPS.map((g) => g.title)).toEqual([
      'Data diri', 'Akun & verifikasi SSCASN', 'Dokumen unggahan', 'Profesi Tenaga Kesehatan (Nakes)'
    ]);
    expect(chk.GROUPS.map((g) => g.items.length)).toEqual([2, 2, 3, 1]);
    expect(chk.GROUPS[0].items).toEqual([0, 3]);
    expect(chk.GROUPS[1].items).toEqual([1, 2]);
    expect(chk.GROUPS[2].items).toEqual([4, 5, 6]);
    expect(chk.GROUPS[3].items).toEqual([7]);
  });
});

describe('CP-012 checklist: hitung progres', () => {
  it('menghitung item tercentang & persentase', () => {
    expect(chk.countDone({})).toBe(0);
    expect(chk.pct({})).toBe(0);
    expect(chk.countDone({ 0: true, 3: true })).toBe(2);
    expect(chk.pct({ 0: true, 3: true })).toBe(25);
    const all = {};
    for (let i = 0; i < 8; i++) all[i] = true;
    expect(chk.countDone(all)).toBe(8);
    expect(chk.pct(all)).toBe(100);
  });

  it('teks progres "N dari 8 siap" & status kartu beranda', () => {
    expect(chk.progressText({ 0: true, 3: true })).toBe('2 dari 8 siap');
    expect(chk.progressText({})).toBe('0 dari 8 siap');
    expect(chk.cardStatusText({})).toBe('Belum dimulai');
    expect(chk.cardStatusText({ 0: true })).toBe('1 dari 8 siap');
    expect(chk.cardStatusText({ 0: true, 1: true })).toBe('2 dari 8 siap');
  });
});

describe('CP-012 checklist: kompatibilitas storage lama', () => {
  beforeEach(() => { installStorage({}); });

  it('progres lama (format sama) terbaca di halaman baru', () => {
    installStorage({ cp_checklist_v1: '{"0":true,"3":true}' });
    const state = chk.readState();
    expect(chk.countDone(state)).toBe(2);
    expect(chk.progressText(state)).toBe('2 dari 8 siap');
  });

  it('menulis kembali ke key yang sama, tanpa mengubah format JSON objek', () => {
    const state = chk.readState();
    state['2'] = true;
    chk.writeState(state);
    expect(globalThis.localStorage.getItem('cp_checklist_v1')).toBe('{"2":true}');
  });

  it('JSON rusak / localStorage tidak tersedia tidak melempar error', () => {
    installStorage({ cp_checklist_v1: '{bukan json' });
    expect(chk.readState()).toEqual({});
    const orig = globalThis.localStorage;
    globalThis.localStorage = undefined;
    expect(chk.readState()).toEqual({});
    expect(() => chk.writeState({ 0: true })).not.toThrow();
    expect(() => chk.resetState()).not.toThrow();
    globalThis.localStorage = orig;
  });
});

describe('CP-012 checklist: audit sumber per item', () => {
  it('hanya item bersumber jelas yang punya penjelasan bertaut', () => {
    expect(Object.keys(chk.ITEM_NOTES).sort()).toEqual(['4', '6', '7']);
    expect(chk.ITEM_NOTES[4].url).toContain('bkn.go.id');
    expect(chk.ITEM_NOTES[6].url).toContain('bkn.go.id');
    expect(chk.ITEM_NOTES[7].url).toBeUndefined();
  });

  it('item tanpa sumber resmi diberi label saran umum', () => {
    expect(Object.keys(chk.GENERAL_ADVICE).sort()).toEqual(['0', '1', '2', '3', '5']);
    expect(chk.GENERAL_ADVICE_LABEL).toBe('Saran umum — bukan syarat resmi');
  });
});
