/**
 * ============================================================
 * tracking-app.js — Logika Vue untuk halaman Tracking DO
 * Tugas Praktik 2 STSI4209 — SITTA Universitas Terbuka
 *
 * Kriteria yang diimplementasikan:
 * 1.1 Arsitektur  : Vue instance terpisah, urutan baku el→data→computed→methods→watch
 * 1.2 Data Binding: mustache, v-text, v-html, v-bind, v-model (di tracking.html)
 * 1.3 Conditional : v-if, v-else-if, v-else, v-show (di tracking.html)
 * 1.4 Computed    : nomorDOBaru, paketDipilih, doFiltered, jumlahDO, statusCount
 *     Methods     : formatRupiah, validasiDO, simpanDO, updateStatus, dll
 * 1.5 Watchers    : (1) jumlahDO, (2) formDO.paketKode, (3) filterStatusDO
 * 1.6 Formulir    : form DO baru + modal riwayat, validasi per field
 * ============================================================
 */

var appTracking = new Vue({
  el: '#app-tracking',

  /* ==========================================================
     1.1 DATA
  ========================================================== */
  data: {

    // Judul halaman — ditampilkan dengan v-text
    judulHalaman: '🚚 Tracking Delivery Order',

    // ── Master data ──
    pengirimanList: [
      { kode: 'REG', nama: 'Reguler (3-5 hari)' },
      { kode: 'EXP', nama: 'Ekspres (1-2 hari)' }
    ],
    paket: [
      { kode: 'PAKET-UT-001', nama: 'PAKET IPS Dasar', isi: ['EKMA4116', 'EKMA4115'], harga: 120000 },
      { kode: 'PAKET-UT-002', nama: 'PAKET IPA Dasar', isi: ['BIOL4201', 'FISIP4001'], harga: 140000 }
    ],

    // ── Data tracking DO (object: key = nomorDO, value = data DO) ──
    tracking: {
      'DO2025-0001': {
        nim:          '123456789',
        nama:         'Rina Wulandari',
        status:       'Dalam Perjalanan',
        ekspedisi:    'REG - Reguler (3-5 hari)',
        tanggalKirim: '2025-08-25',
        paket:        'PAKET-UT-001',
        total:        120000,
        perjalanan: [
          { waktu: '2025-08-25 10:12:20', keterangan: 'Penerimaan di Loket: TANGSEL' },
          { waktu: '2025-08-25 14:07:56', keterangan: 'Tiba di Hub: JAKSEL' },
          { waktu: '2025-08-26 08:44:01', keterangan: 'Diteruskan ke Kantor Tujuan' }
        ]
      },
      'DO2025-0002': {
        nim:          '987654321',
        nama:         'Budi Santoso',
        status:       'Selesai',
        ekspedisi:    'EXP - Ekspres (1-2 hari)',
        tanggalKirim: '2025-08-20',
        paket:        'PAKET-UT-002',
        total:        140000,
        perjalanan: [
          { waktu: '2025-08-20 09:00:00', keterangan: 'Paket diterima di gudang' },
          { waktu: '2025-08-21 15:30:00', keterangan: 'Terkirim ke alamat tujuan' }
        ]
      }
    },

    // ── State form DO baru ──
    formDO: {
      nim:          '',
      nama:         '',
      ekspedisi:    '',
      paketKode:    '',
      tanggalKirim: new Date().toISOString().slice(0, 10) // default: hari ini
    },
    errDO: {},

    // ── State filter daftar DO ──
    cariDO:         '',
    filterStatusDO: '',

    // ── Notifikasi ──
    notifDO:    '',
    notifError: '',

    // ── Modal tambah riwayat ──
    modalRiwayat: {
      show:        false,
      noDO:        '',
      waktu:       '',
      keterangan:  '',
      submitted:   false
    }
  },

  /* ==========================================================
     1.4 COMPUTED PROPERTY
  ========================================================== */
  computed: {

    /**
     * nomorDOBaru — generate nomor DO berikutnya secara otomatis.
     * Format: DOtahun-XXXX (4 digit sequence, padding nol)
     * Computed: dihitung ulang hanya saat this.tracking berubah.
     */
    nomorDOBaru: function () {
      var tahun  = new Date().getFullYear();
      var prefix = 'DO' + tahun + '-';

      // Cari sequence number terbesar yang ada
      var maxSeq = 0;
      Object.keys(this.tracking).forEach(function (k) {
        if (k.startsWith(prefix)) {
          var seq = parseInt(k.replace(prefix, ''), 10);
          if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
        }
      });

      return prefix + String(maxSeq + 1).padStart(4, '0');
    },

    /**
     * paketDipilih — cari objek paket berdasarkan kode yang dipilih di form.
     * Digunakan untuk tampilkan detail isi paket dan total harga.
     * Mengembalikan null jika belum dipilih.
     */
    paketDipilih: function () {
      if (!this.formDO.paketKode) return null;
      var kode = this.formDO.paketKode;
      return this.paket.find(function (p) { return p.kode === kode; }) || null;
    },

    /**
     * jumlahDO — total seluruh Delivery Order yang ada.
     */
    jumlahDO: function () {
      return Object.keys(this.tracking).length;
    },

    /**
     * statusCount — hitung jumlah DO per status untuk kartu statistik.
     */
    statusCount: function () {
      var baru       = 0;
      var perjalanan = 0;
      var selesai    = 0;
      Object.values(this.tracking).forEach(function (item) {
        if (item.status === 'Baru')               baru++;
        else if (item.status === 'Dalam Perjalanan') perjalanan++;
        else if (item.status === 'Selesai')          selesai++;
      });
      return { baru: baru, perjalanan: perjalanan, selesai: selesai };
    },

    /**
     * doFiltered — filter daftar DO berdasarkan pencarian teks dan status.
     * Mengembalikan object { noDO: dataItem } yang terfilter, diurutkan terbaru.
     */
    doFiltered: function () {
      var self   = this;
      var result = {};

      // Urutkan key dari terbaru ke terlama (string sort descending)
      var keys = Object.keys(this.tracking).sort().reverse();

      keys.forEach(function (key) {
        var item = self.tracking[key];

        // Filter pencarian teks: nomor DO, nama, NIM
        if (self.cariDO.trim()) {
          var q = self.cariDO.toLowerCase();
          var cocok = key.toLowerCase().includes(q)  ||
                      (item.nama && item.nama.toLowerCase().includes(q)) ||
                      (item.nim  && item.nim.toLowerCase().includes(q));
          if (!cocok) return;
        }

        // Filter status
        if (self.filterStatusDO && item.status !== self.filterStatusDO) return;

        result[key] = item;
      });

      return result;
    }
  },

  /* ==========================================================
     1.5 WATCHERS
  ========================================================== */
  watch: {

    /**
     * WATCHER 1: Pantau jumlah DO.
     * Setiap kali DO baru dibuat → tampilkan notifikasi sukses.
     * newJml vs oldJml: bedakan penambahan vs pengurangan.
     */
    jumlahDO: function (newJml, oldJml) {
      if (newJml > oldJml) {
        console.log('[SITTA Tracking] DO bertambah, total sekarang:', newJml);
        this.notifDO = '✅ Delivery Order berhasil dibuat. Total DO: ' + newJml;
      }
    },

    /**
     * WATCHER 2: Pantau pemilihan paket di form DO.
     * Saat paket dipilih → hapus error validasi field paket secara langsung.
     * Menggunakan notasi 'objek.properti' untuk nested watch.
     */
    'formDO.paketKode': function (newVal) {
      if (newVal) {
        // Hapus error paket langsung saat user memilih
        Vue.delete(this.errDO, 'paket');
        console.log('[SITTA Tracking] Paket dipilih:', newVal);
      }
    },

    /**
     * WATCHER 3: Pantau perubahan filter status DO.
     * Log setiap perubahan filter untuk keperluan audit.
     */
    filterStatusDO: function (newVal, oldVal) {
      console.log('[SITTA Tracking] Filter status berubah: "' + oldVal + '" → "' + (newVal || 'Semua') + '"');
    }
  },

  /* ==========================================================
     1.4 METHODS
  ========================================================== */
  methods: {

    /** formatRupiah — format angka ke format mata uang Rupiah */
    formatRupiah: function (angka) {
      if (!angka && angka !== 0) return '0';
      return Number(angka).toLocaleString('id-ID');
    },

    /**
     * validasiDO — validasi semua field form DO sebelum disimpan.
     * Error disimpan ke this.errDO → ditampilkan di HTML per field.
     */
    validasiDO: function () {
      var e = {};

      // Validasi wajib diisi
      if (!this.formDO.nim.trim())       e.nim          = 'NIM wajib diisi.';
      if (!this.formDO.nama.trim())      e.nama         = 'Nama wajib diisi.';
      if (!this.formDO.ekspedisi)        e.ekspedisi    = 'Pilih ekspedisi pengiriman.';
      if (!this.formDO.paketKode)        e.paket        = 'Pilih paket bahan ajar.';
      if (!this.formDO.tanggalKirim)     e.tanggalKirim = 'Tanggal kirim wajib diisi.';

      // Validasi format NIM: harus 9–12 digit angka
      if (this.formDO.nim && !/^\d{9,12}$/.test(this.formDO.nim)) {
        e.nim = 'NIM harus terdiri dari 9–12 digit angka.';
      }

      this.errDO = e;
      return Object.keys(e).length === 0;
    },

    /**
     * simpanDO — buat Delivery Order baru jika validasi lolos.
     * Menggunakan Vue.set agar properti baru di object tracking bersifat reaktif.
     */
    simpanDO: function () {
      if (!this.validasiDO()) return;

      var noDO  = this.nomorDOBaru;
      var paket = this.paketDipilih;

      // Vue.set wajib untuk menambah properti baru ke object agar reaktif
      Vue.set(this.tracking, noDO, {
        nim:          this.formDO.nim,
        nama:         this.formDO.nama,
        status:       'Baru',
        ekspedisi:    this.formDO.ekspedisi,
        tanggalKirim: this.formDO.tanggalKirim,
        paket:        paket ? paket.kode : '',
        total:        paket ? paket.harga : 0,
        perjalanan:   []
      });

      // Reset form setelah simpan
      this.formDO = {
        nim:          '',
        nama:         '',
        ekspedisi:    '',
        paketKode:    '',
        tanggalKirim: new Date().toISOString().slice(0, 10)
      };
      this.errDO = {};
      // Notif akan diisi otomatis oleh watcher jumlahDO
    },

    /**
     * updateStatus — ubah status DO ke nilai baru.
     * Menggunakan Vue.set agar perubahan nested object terdeteksi.
     */
    updateStatus: function (noDO, statusBaru) {
      if (!this.tracking[noDO]) return;
      var updated = Object.assign({}, this.tracking[noDO], { status: statusBaru });
      Vue.set(this.tracking, noDO, updated);
      this.notifDO = '🔄 ' + noDO + ' diperbarui ke status: ' + statusBaru;
    },

    /**
     * bukaTambahRiwayat — buka modal tambah riwayat untuk DO tertentu.
     */
    bukaTambahRiwayat: function (noDO) {
      this.modalRiwayat = {
        show:       true,
        noDO:       noDO,
        waktu:      this.sekarang(),
        keterangan: '',
        submitted:  false
      };
    },

    /**
     * simpanRiwayat — tambahkan titik riwayat baru ke perjalanan DO.
     */
    simpanRiwayat: function () {
      this.modalRiwayat.submitted = true;
      if (!this.modalRiwayat.keterangan.trim()) return;

      var noDO    = this.modalRiwayat.noDO;
      var doItem  = this.tracking[noDO];
      if (!doItem) return;

      var perjalananBaru = (doItem.perjalanan || []).slice();
      perjalananBaru.push({
        waktu:      this.modalRiwayat.waktu || this.sekarang(),
        keterangan: this.modalRiwayat.keterangan.trim()
      });

      Vue.set(this.tracking, noDO, Object.assign({}, doItem, { perjalanan: perjalananBaru }));
      this.notifDO = '📍 Riwayat pengiriman ' + noDO + ' berhasil ditambahkan.';
      this.modalRiwayat.show = false;
    },

    /** sekarang — kembalikan datetime lokal saat ini sebagai string */
    sekarang: function () {
      var now = new Date();
      var pad = function (n) { return String(n).padStart(2, '0'); };
      return now.getFullYear()      + '-' +
             pad(now.getMonth()+1)  + '-' +
             pad(now.getDate())     + ' ' +
             pad(now.getHours())    + ':' +
             pad(now.getMinutes())  + ':' +
             pad(now.getSeconds());
    }
  }
});
