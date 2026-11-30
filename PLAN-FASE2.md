# Fase 2 — Rencana Desain (ditulis sebelum coding)

## Token system (6 hex bernama)

| Token | Hex | Pakai untuk |
|---|---|---|
| `--paper` | #F7FAFC | latar halaman (putih kebiruan sangat muda) |
| `--ink` | #1F3A54 | teks utama (biru-tinta gelap) |
| `--accent` | #0E7490 | tombol primer, tautan, fokus (teal-tinta — sengaja BUKAN biru instansi, BUKAN merah) |
| `--amber` | #B45309 | HANYA status tenggat/mendesak |
| `--green` | #15803D | HANYA status siap/lolos |
| `--red` | #B91C1C | HANYA status risiko TMS |

Tipografi: Plus Jakarta Sans 400/600/800, skala 14/16/20/28/40, fallback system sans. `font-variant-numeric: tabular-nums` untuk angka countdown, kuota, gaji. Lebar baca maks ±70 ch. Sentence case, tanpa label KAPITAL di atas judul.
Spacing: 4/8/12/16/24/32. Radius: 10 (komponen) / 14 (kartu). Tanpa gradient, tanpa shadow dekoratif (hanya border halus + 1 shadow fokus).

## Wireframe ASCII beranda (mobile 375px)

```
┌─────────────────────────────┐
│ CPNS Kita        (top bar)  │
├─────────────────────────────┤
│ HERO: STATUS TENGGAT        │
│ ┌─────────────────────────┐ │
│ │ 27 Nov 2026 — DIBUKA    │ │  <- badge amber bila mendesak
│ │   ▏ N hari              │ │  <- 1 angka besar (40px, tabular)
│ │   ▏ tutup pendaftaran   │ │
│ │ SKD: menunggu pengum.   │ │
│ │ Diperbarui 30 Nov · Sumber resmi ↗ │
│ └─────────────────────────┘ │
├─────────────────────────────┤
│ Pencari Formasi             │
│ [ Kata kunci            ]   │
│ [ Filter ▾ · 2 aktif ]      │  <- mobile: bottom sheet
│ ─────────────────────────── │
│ Jabatan            Kuota 12 │  <- baris padat, bukan kartu
│ Instansi · S-1 · Rp 4,2jt   │
│ ─────────────────────────── │
│ …                           │
├─────────────────────────────┤
│ Checklist Anti-TMS          │
│ ▓▓▓▓▓░░░░░ 5/8 siap         │  <- bar progres
│ ☑ NIK & KK sinkron Dukcapil │  <- tap ≥44px
│ ☐ Transkrip siap diunggah   │
│ …                           │
├─────────────────────────────┤
│ (konten, privasi, harga)    │
├─────────────────────────────┤
│ [Formasi] [TryOut] [Audit]  │  <- bottom tab bar, aktif = teal
└─────────────────────────────┘
```

## Cek anti-template-generik & apa yang berubah dari versi lama
1. Merah #B91C1C dulu jadi warna primer tombol/tautan — BENTROK dengan semantik "merah = risiko TMS". Diganti teal-tinta #0E7490; merah kini muncul hanya di hasil risiko TMS.
2. Hero dulu kartu countdown generik (2 kotak angka sama besar). Kini satu angka dominan + status, tanggal pembaruan & sumber resmi melekat.
3. Baris hasil formasi dibuat padat & mudah dipindai (jabatan + kuota di kanan), bukan kartu identik besar.
4. Navigasi mobile: bottom tab bar 3 item (Formasi/TryOut/Audit) — desktop tetap top bar.
5. Gerak minimal: transisi hanya pada bottom sheet & checklist centang; `prefers-reduced-motion` mematikan semuanya.
