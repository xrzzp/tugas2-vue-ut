/**
 * ============================================================
 * stok-app.js — Logika Vue untuk halaman Stok Bahan Ajar
 * Tugas Praktik 2 STSI4209 — SITTA Universitas Terbuka
 *
 * Kriteria yang diimplementasikan:
 * 1.1 Arsitektur : Vue instance terpisah, urutan el→data→computed→methods→watch
 * 1.2 Data Binding: mustache, v-text, v-html, v-bind, v-model (di stok.html)
 * 1.3 Conditional : v-if, v-else-if, v-else, v-show (di stok.html)
 * 1.4 Computed    : stokFiltered (cached filter+sort), reorderList, jumlahStok
 *     Methods     : formatRupiah, setSort, resetFilter, validasiForm, simpanTambah, dll
 * 1.5 Watchers    : (1) stok deep+immediate, (2) filterUpbjj, (3) filterCari
 * 1.6 Formulir    : form tambah + form edit, validasi per field (di stok.html)
 * ============================================================
 */

var app = new Vue({
  el: '#app',

  /* ==========================================================
     1.1 DATA — semua state reaktif aplikasi
  ========================================================== */
  data: {

    // Judul halaman — ditampilkan dengan v-text di HTML
    judulHalaman: '📦 Stok Bahan Ajar',

    // ── Master list (dropdown options) ──
    upbjjList:    ['Jakarta', 'Surabaya', 'Makassar', 'Padang', 'Denpasar'],
    kategoriList: ['MK Wajib', 'MK Pilihan', 'Praktikum', 'Problem-Based'],

    // ── Data utama stok bahan ajar ──
    stok: [
      {
        kode:        'EKMA4116',
        judul:       'Pengantar Manajemen',
        kategori:    'MK Wajib',
        upbjj:       'Jakarta',
        lokasiRak:   'R1-A3',
        harga:       65000,
        qty:         28,
        safety:      20,
        catatanHTML: '<em>Edisi 2024, cetak ulang</em>'
      },
      {
        kode:        'EKMA4115',
        judul:       'Pengantar Akuntansi',
        kategori:    'MK Wajib',
        upbjj:       'Jakarta',
        lokasiRak:   'R1-A4',
        harga:       60000,
        qty:         7,
        safety:      15,
        catatanHTML: '<strong>Cover baru tersedia</strong>'
      },
      {
        kode:        'BIOL4201',
        judul:       'Biologi Umum (Praktikum)',
        kategori:    'Praktikum',
        upbjj:       'Surabaya',
        lokasiRak:   'R3-B2',
        harga:       80000,
        qty:         12,
        safety:      10,
        catatanHTML: 'Butuh <u>pendingin</u> untuk kit basah'
      },
      {
        kode:        'FISIP4001',
        judul:       'Dasar-Dasar Sosiologi',
        kategori:    'MK Pilihan',
        upbjj:       'Makassar',
        lokasiRak:   'R2-C1',
        harga:       55000,
        qty:         2,
        safety:      8,
        catatanHTML: 'Stok <i>menipis</i>, prioritaskan reorder'
      },
      {
        kode:        'MKWU4108',
        judul:       'Bahasa Indonesia',
        kategori:    'MK Wajib',
        upbjj:       'Padang',
        lokasiRak:   'R1-B1',
        harga:       45000,
        qty:         0,
        safety:      5,
        catatanHTML: '<strong style="color:red">Stok habis!</strong>'
      }
    ],

    // ── State filter & sort ──
    filterUpbjj:    '',
    filterKategori: '',
    filterReorder:  false,
    filterCari:     '',
    sortKey:        '',

    // ── State modal tambah ──
    showModalTambah: false,
    form: {
      kode: '', judul: '', kategori: '', upbjj: '',
      lokasiRak: '', harga: null, qty: null, safety: null,
      catatanHTML: ''
    },
    errors: {},

    // ── State modal edit ──
    showModalEdit: false,
    formEdit:      {},
    errorsEdit:    {},

    // ── Notifikasi (diisi oleh watcher) ──
    notifStok:   '',
    notifSukses: '',

    // ── Log aktivitas watcher (ditampilkan di console) ──
    logAktivitas: []
  },

  /* ==========================================================
     1.4 COMPUTED PROPERTY
     Hasil di-cache: hanya dihitung ulang saat dependensinya
     berubah. Tidak re-compute jika data lain yang berubah.
  ========================================================== */
  computed: {

    /**
     * stokFiltered — menggabungkan semua filter + sort dalam satu computed.
     * Digunakan oleh v-for di tabel utama stok.html.
     * CACHED: tidak re-compute jika tidak ada perubahan pada
     * stok, filterUpbjj, filterKategori, filterReorder, filterCari, sortKey.
     */
    stokFiltered: function () {
      var list = this.stok.slice(); // salin array agar tidak mutasi data asli

      // Filter 1: berdasarkan UPBJJ / UT-Daerah
      if (this.filterUpbjj) {
        list = list.filter(function (item) {
          return item.upbjj === this.filterUpbjj;
        }, this);
      }

      // Filter 2: berdasarkan Kategori MK (dependent pada filterUpbjj)
      if (this.filterKategori) {
        list = list.filter(function (item) {
          return item.kategori === this.filterKategori;
        }, this);
      }

      // Filter 3: hanya tampilkan yang perlu reorder (qty < safety)
      if (this.filterReorder) {
        list = list.filter(function (item) {
          return item.qty < item.safety;
        });
      }

      // Filter 4: pencarian teks pada judul dan kode
      if (this.filterCari.trim()) {
        var q = this.filterCari.toLowerCase();
        list = list.filter(function (item) {
          return (
            item.judul.toLowerCase().includes(q) ||
            item.kode.toLowerCase().includes(q)
          );
        });
      }

      // Sort: judul / qty / harga
      if (this.sortKey === 'judul') {
        list.sort(function (a, b) { return a.judul.localeCompare(b.judul); });
      } else if (this.sortKey === 'qty') {
        list.sort(function (a, b) { return a.qty - b.qty; });
      } else if (this.sortKey === 'harga') {
        list.sort(function (a, b) { return a.harga - b.harga; });
      }

      return list;
    },

    /**
     * reorderList — daftar bahan ajar yang stoknya di bawah safety stock.
     * Dihitung dari seluruh data stok (bukan hasil filter).
     * Digunakan oleh panel reorder dan watcher notifikasi.
     */
    reorderList: function () {
      return this.stok.filter(function (item) {
        return item.qty < item.safety;
      });
    },

    /**
     * jumlahStok — ringkasan statistik stok.
     * Computed property yang mengembalikan objek.
     */
    jumlahStok: function () {
      var total   = this.stok.length;
      var kosong  = this.stok.filter(function (i) { return i.qty === 0; }).length;
      var menipis = this.stok.filter(function (i) { return i.qty > 0 && i.qty < i.safety; }).length;
      var aman    = total - kosong - menipis;
      return { total: total, kosong: kosong, menipis: menipis, aman: aman };
    }
  },

  /* ==========================================================
     1.5 WATCHERS — memantau perubahan data secara reaktif
  ========================================================== */
  watch: {

    /**
     * WATCHER 1: Pantau seluruh array stok (deep watch).
     * Dipanggil setiap ada perubahan di dalam objek stok manapun.
     * Menghasilkan notifikasi jika ada stok menipis atau kosong.
     *
     * deep: true      → pantau perubahan properti di dalam objek array
     * immediate: true → jalankan handler saat halaman pertama kali load
     */
    stok: {
      handler: function (newStok) {
        var kosong  = newStok.filter(function (i) { return i.qty === 0; });
        var menipis = newStok.filter(function (i) { return i.qty > 0 && i.qty < i.safety; });

        var pesan = '';
        if (kosong.length > 0)  pesan += kosong.length  + ' bahan ajar habis stok. ';
        if (menipis.length > 0) pesan += menipis.length + ' bahan ajar stok menipis.';
        this.notifStok = pesan;

        // Catat log aktivitas
        this.logAktivitas.push('[Watcher stok] ' + new Date().toLocaleTimeString() + ' — data stok diperbarui');
      },
      deep:      true,
      immediate: true
    },

    /**
     * WATCHER 2: Pantau perubahan filterUpbjj (filter UT-Daerah).
     * Ketika UPBJJ dikosongkan → reset filterKategori otomatis.
     * Ini mendukung fitur "dependent options" pada filter.
     */
    filterUpbjj: function (newVal, oldVal) {
      if (!newVal) {
        this.filterKategori = ''; // reset kategori jika UPBJJ dikosongkan
      }
      this.logAktivitas.push('[Watcher filterUpbjj] Berubah: "' + oldVal + '" → "' + newVal + '"');
    },

    /**
     * WATCHER 3: Pantau teks pencarian (filterCari).
     * Log setiap pencarian dengan panjang > 2 karakter untuk audit.
     */
    filterCari: function (newVal) {
      if (newVal.length > 2) {
        this.logAktivitas.push('[Watcher filterCari] Pencarian: "' + newVal + '"');
        console.log('[SITTA Stok] Pencarian aktif:', newVal);
      }
    }
  },

  /* ==========================================================
     1.4 METHODS — fungsi-fungsi aksi dan helper
  ========================================================== */
  methods: {

    /**
     * formatRupiah — helper method untuk format angka ke Rupiah.
     * Dipanggil dari template dengan {{ formatRupiah(item.harga) }}
     */
    formatRupiah: function (angka) {
      if (angka === null || angka === undefined) return '0';
      return Number(angka).toLocaleString('id-ID');
    },

    /**
     * setSort — toggle sort key saat header kolom diklik.
     * Jika kolom sama diklik lagi → sort dimatikan.
     */
    setSort: function (key) {
      this.sortKey = (this.sortKey === key) ? '' : key;
    },

    /**
     * resetFilter — kembalikan semua filter & sort ke kondisi awal.
     */
    resetFilter: function () {
      this.filterUpbjj    = '';
      this.filterKategori = '';
      this.filterReorder  = false;
      this.filterCari     = '';
      this.sortKey        = '';
    },

    // ── MODAL TAMBAH ──

    /**
     * bukaModalTambah — bersihkan form lalu tampilkan modal tambah.
     */
    bukaModalTambah: function () {
      this.form = {
        kode: '', judul: '', kategori: '', upbjj: '',
        lokasiRak: '', harga: null, qty: null, safety: null,
        catatanHTML: ''
      };
      this.errors = {};
      this.showModalTambah = true;
    },

    /**
     * validasiForm — periksa semua field form tambah.
     * Mengembalikan true jika valid, false jika ada error.
     * Error disimpan ke this.errors → ditampilkan per field di HTML.
     */
    validasiForm: function () {
      var e    = {};
      var self = this;

      // Validasi field wajib
      if (!this.form.kode)    e.kode    = 'Kode MK wajib diisi.';
      if (!this.form.judul)   e.judul   = 'Judul wajib diisi.';
      if (!this.form.kategori) e.kategori = 'Pilih kategori mata kuliah.';
      if (!this.form.upbjj)   e.upbjj   = 'Pilih UT-Daerah (UPBJJ).';

      // Validasi angka
      if (this.form.harga === null || this.form.harga < 0)
        e.harga  = 'Harga harus angka ≥ 0.';
      if (this.form.qty === null || this.form.qty < 0)
        e.qty    = 'Stok harus angka ≥ 0.';
      if (this.form.safety === null || this.form.safety < 0)
        e.safety = 'Safety stock harus angka ≥ 0.';

      // Validasi format kode: hanya huruf, angka, tanpa spasi
      if (this.form.kode && !/^[A-Za-z0-9]+$/.test(this.form.kode)) {
        e.kode = 'Kode MK hanya boleh huruf dan angka (tanpa spasi).';
      }

      // Cek duplikat kode
      var adaDuplikat = this.stok.some(function (item) {
        return item.kode.toLowerCase() === self.form.kode.toLowerCase();
      });
      if (adaDuplikat) e.kode = 'Kode MK sudah ada dalam daftar.';

      this.errors = e;
      return Object.keys(e).length === 0;
    },

    /**
     * simpanTambah — tambahkan item baru ke array stok
     * jika validasi lolos.
     */
    simpanTambah: function () {
      if (!this.validasiForm()) return; // hentikan jika tidak valid

      this.stok.push({
        kode:        this.form.kode.toUpperCase(),
        judul:       this.form.judul,
        kategori:    this.form.kategori,
        upbjj:       this.form.upbjj,
        lokasiRak:   this.form.lokasiRak || '-',
        harga:       Number(this.form.harga),
        qty:         Number(this.form.qty),
        safety:      Number(this.form.safety),
        catatanHTML: this.form.catatanHTML || ''
      });

      this.notifSukses     = '✅ Bahan ajar "' + this.form.judul + '" berhasil ditambahkan.';
      this.showModalTambah = false;
    },

    // ── MODAL EDIT ──

    /**
     * bukaModalEdit — salin data item ke formEdit lalu tampilkan modal.
     * Menggunakan Object.assign agar tidak mutasi data asli sebelum disimpan.
     */
    bukaModalEdit: function (item) {
      this.formEdit  = Object.assign({}, item);
      this.errorsEdit = {};
      this.showModalEdit = true;
    },

    /**
     * validasiFormEdit — validasi form edit (lebih sederhana dari tambah).
     */
    validasiFormEdit: function () {
      var e = {};
      if (!this.formEdit.judul)                              e.judul  = 'Judul wajib diisi.';
      if (this.formEdit.harga === null || this.formEdit.harga < 0) e.harga  = 'Harga harus ≥ 0.';
      if (this.formEdit.qty   === null || this.formEdit.qty   < 0) e.qty    = 'Stok harus ≥ 0.';
      if (this.formEdit.safety === null || this.formEdit.safety < 0) e.safety = 'Safety stock harus ≥ 0.';
      this.errorsEdit = e;
      return Object.keys(e).length === 0;
    },

    /**
     * simpanEdit — update item di array stok menggunakan Vue.set
     * untuk memastikan reaktivitas Vue berjalan dengan benar.
     */
    simpanEdit: function () {
      if (!this.validasiFormEdit()) return;

      var self = this;
      var idx  = this.stok.findIndex(function (item) {
        return item.kode === self.formEdit.kode;
      });

      if (idx !== -1) {
        // Vue.set wajib digunakan agar perubahan pada index array terdeteksi Vue
        Vue.set(this.stok, idx, Object.assign({}, this.formEdit));
        this.notifSukses = '✅ Data "' + this.formEdit.judul + '" berhasil diperbarui.';
      }

      this.showModalEdit = false;
    }
  }
});
