// CP-009: chip tahap aktif, hitung mundur WIB, format tanggal id-ID (Vitest).
// Sumber data: data/jadwal.json (10 tahap, prioritas_chip eksplisit).
import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import CPNSEngine from '../js/cpns-engine.js';

const { pickMainChip, daysUntilWIB, fmtTanggalID, fmtRangeID } = CPNSEngine;
const jadwal = JSON.parse(readFileSync(new URL('../data/jadwal.json', import.meta.url), 'utf8'));

// helper: Date dari "YYYY-MM-DD" + jam WIB secara eksplisit (UTC+7)
function wib(iso, jam = '00:00') {
  return new Date(`${iso}T${jam}:00+07:00`);
}

describe('CP-009 pickMainChip (chip utama)', () => {
  // Contoh tanggal wajib dari spesifikasi (zona WIB):
  const kasus = [
    ['2026-12-01', 'Pendaftaran dibuka'],            // pendaftaran menang atas tahap paralel
    ['2026-12-22', 'Seleksi administrasi'],          // paralel jadi chip karena satu-satunya aktif
    ['2027-01-05', 'Pengumuman hasil administrasi'],
    ['2027-02-03', 'Pelaksanaan SKD'],
    ['2027-03-10', 'Jadwal berikutnya segera diumumkan'] // tak ada tahap mencakup
  ];
  for (const [iso, harapan] of kasus) {
    test(`${iso} → "${harapan}"`, () => {
      const chip = pickMainChip(jadwal.jadwal, wib(iso, '12:00'));
      expect(chip.label).toBe(harapan);
    });
  }

  test('prioritas dari field prioritas_chip, bukan urutan array', () => {
    const stages = jadwal.jadwal.slice().reverse(); // balik urutan array
    const chip = pickMainChip(stages, wib('2026-12-01', '12:00'));
    expect(chip.label).toBe('Pendaftaran dibuka');
  });

  test('tahap paralel tidak jadi chip saat ada kandidat non-paralel', () => {
    const paralel = { id: 'x', label: 'Paralel X', tanggal: '2026-11-27', tanggal_selesai: '2027-01-04', parallel: true, prioritas_chip: 1 };
    const utama = { id: 'y', label: 'Utama Y', tanggal: '2026-11-28', tanggal_selesai: '2026-12-15', prioritas_chip: 2 };
    const chip = pickMainChip([paralel, utama], wib('2026-12-01', '12:00'));
    expect(chip.label).toBe('Utama Y');
  });
});

describe('CP-009 daysUntilWIB (aturan hitung mundur)', () => {
  // Aturan (dipakai UI & tes): hari = selisih `now` ke akhir hari tanggal
  // tujuan (23:59:59 WIB), dibulatkan KE ATAS; UI tidak pernah menampilkan
  // "0 hari lagi" (hari-H → "Hari terakhir").
  test('sore hari H → masih 1 hari (ceil sisa jam)', () => {
    // 21 Des 2026 10:00 WIB vs target akhir hari 21 Des → ~14 jam sisa → ceil(0.58) = 1
    expect(daysUntilWIB('2026-12-21', wib('2026-12-21', '10:00'))).toBe(1);
  });
  test('pukul 23:59 WIB di hari terakhir → 1 (belum lewat akhir hari)', () => {
    expect(daysUntilWIB('2026-12-21', wib('2026-12-21', '23:59'))).toBe(1);
  });
  test('tanggal target penuh dari pagi → 1 hari', () => {
    expect(daysUntilWIB('2026-12-21', wib('2026-12-21', '00:00'))).toBe(1);
  });
  test('sehari sebelumnya → 2 hari', () => {
    expect(daysUntilWIB('2026-12-21', wib('2026-12-20', '12:00'))).toBe(2);
  });
  test('lewat tenggat → 0 (UI ganti, tidak menampilkan "0 hari lagi")', () => {
    expect(daysUntilWIB('2026-12-21', wib('2026-12-22', '12:00'))).toBe(0);
  });
  test('tanpa tanggal → null (UI tampilkan "—", bukan angka tebakan)', () => {
    expect(daysUntilWIB(null, new Date())).toBeNull();
  });
});

describe('CP-009 format tanggal id-ID', () => {
  test('fmtTanggalID', () => {
    expect(fmtTanggalID('2026-12-01')).toBe('1 Des 2026');
    expect(fmtTanggalID('2027-02-02')).toBe('2 Feb 2027');
  });
  test('fmtRangeID', () => {
    expect(fmtRangeID('2027-02-02', '2027-02-21')).toBe('2–21 Feb 2027');
    expect(fmtRangeID('2027-01-27', '2027-02-01')).toBe('27 Jan – 1 Feb 2027');
    expect(fmtRangeID('2026-11-27', '2027-01-04')).toBe('27 Nov 2026 – 4 Jan 2027');
    expect(fmtRangeID('2026-12-01', null)).toBe('1 Des 2026');
  });
});

describe('CP-009 tanpa duplikasi teks per tahap', () => {
  test('catatan tidak mengulang label atau tanggal ISO', () => {
    for (const s of jadwal.jadwal) {
      if (!s.catatan) continue;
      expect(s.catatan.toLowerCase().startsWith(String(s.label).toLowerCase() + ':')).toBeFalsy();
      expect(s.catatan).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      const kali = (s.catatan.match(/Tutup 21 Des 2026/g) || []).length;
      expect(kali).toBeLessThanOrEqual(1);
    }
  });
  test('setiap tahap punya prioritas_chip angka unik', () => {
    const pris = jadwal.jadwal.map(s => s.prioritas_chip);
    expect(pris.length).toBe(10);
    expect(new Set(pris).size).toBe(10);
    pris.forEach(p => expect(typeof p).toBe('number'));
  });
});
