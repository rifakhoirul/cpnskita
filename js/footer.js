/* CP-024: footer satu sumber untuk semua halaman (kecuali mode ujian Mini CAT — #app-footer disembunyikan via focus mode) */
(function () {
  var f = document.getElementById('app-footer');
  if (!f) return;
  f.innerHTML =
    '<p>CPNS Kita — alat bantu persiapan CPNS (Calon Pegawai Negeri Sipil) 2026. Independen, bukan bagian dari BKN (Badan Kepegawaian Negara)/SSCASN (Sistem Seleksi Calon Aparatur Sipil Negara)/KemenPANRB (Kementerian Pendayagunaan Aparatur Negara dan Reformasi Birokrasi).</p>' +
    '<p>Bantuan &amp; pertanyaan: <a href="mailto:kode@cvkita.id">kode@cvkita.id</a></p>' +
    '<p><a href="index.html#faq">FAQ</a> · <a href="index.html#istilah">Istilah</a> · <a href="paket.html">CPNS Kita Pro</a> · <a href="privacy.html">Privasi</a> · <a href="terms.html">Ketentuan</a> · <a href="disclaimer.html">Disclaimer</a></p>';
})();
