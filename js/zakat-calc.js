import { KADAR, NISAB, HARGA_EMAS_PER_GRAM } from "./zakat-config.js";

export const rp = (n) => "Rp. " + Math.round(n).toLocaleString("id-ID");
const num = (n) => Math.round(n).toLocaleString("id-ID");
const gr = (n) => n.toLocaleString("id-ID", { maximumFractionDigits: 3 });
const dash = (n) => (n ? rp(n) : "—");
const PERSEN = "2,5%";

export const defaults = () => ({
  penghasilan: { gaji: 0, lain: 0 },
  perusahaan: { jenis: "industri", pendapatan: 0, aktiva: 0, pasiva: 0 },
  perdagangan: { aset: 0, laba: 0 },
  emas: { gram: 0, harga: HARGA_EMAS_PER_GRAM },
});

/* Pola umum: total rupiah dibanding nisab rupiah */
function byRupiah({
  total,
  nisab,
  rows,
  label,
  computed = {},
  kosongText,
  basis,
}) {
  const base = { rows, label, computed, canPay: false };
  if (!total) {
    return {
      ...base,
      status: "kosong",
      statusText: kosongText,
      progress: { pct: 0, text: "0% dari jumlah nisab" },
      amount: rp(0),
      formula: `${PERSEN} dari ${basis}`,
    };
  }
  const pct = Math.round((total / nisab) * 100);
  const progress = { pct, text: `${pct}% dari jumlah nisab` };
  if (total < nisab) {
    return {
      ...base,
      status: "belum",
      statusText: "Belum wajib zakat",
      progress,
      amount: rp(0),
      formula: "Belum mencapai nisab",
    };
  }
  return {
    ...base,
    status: "wajib",
    statusText: "Wajib zakat",
    progress,
    canPay: true,
    amount: rp(total * KADAR),
    formula: `${PERSEN} × ${rp(total)}`,
  };
}

function penghasilan({ gaji, lain }) {
  const total = gaji + lain;
  return byRupiah({
    total,
    nisab: NISAB.penghasilanBulan,
    label: "Zakat Anda per bulan",
    rows: [
      ["Penghasilan", dash(total)],
      ["Nisab per bulan", rp(NISAB.penghasilanBulan)],
    ],
    kosongText: "Isi gaji di samping",
    basis: "penghasilan",
  });
}

function perusahaan({ jenis, pendapatan, aktiva, pasiva }) {
  const nisab = NISAB.rupiahTahun;
  if (jenis === "jasa") {
    return byRupiah({
      total: pendapatan,
      nisab,
      label: "Zakat Anda per tahun",
      rows: [
        ["Pendapatan sebelum pajak", dash(pendapatan)],
        ["Nisab per tahun", rp(nisab)],
      ],
      kosongText: "Isi pendapatan di samping",
      basis: "pendapatan",
    });
  }
  const jumlah = Math.max(0, aktiva - pasiva);
  return byRupiah({
    total: jumlah,
    nisab,
    label: "Zakat Anda per tahun",
    computed: { jumlah: num(jumlah) },
    rows: [
      ["Aktiva lancar", dash(aktiva)],
      ["Pasiva lancar", pasiva ? "− " + rp(pasiva) : "—"],
      ["Jumlah", dash(jumlah)],
      ["Nisab per tahun", rp(nisab)],
    ],
    kosongText: "Isi aktiva lancar di samping",
    basis: "jumlah",
  });
}

function perdagangan({ aset, laba }) {
  const jumlah = aset + laba;
  return byRupiah({
    total: jumlah,
    nisab: NISAB.rupiahTahun,
    label: "Zakat Anda per tahun",
    computed: { jumlah: num(jumlah) },
    rows: [
      ["Aset lancar", dash(aset)],
      ["Laba", dash(laba)],
      ["Jumlah", dash(jumlah)],
      ["Nisab per tahun", rp(NISAB.rupiahTahun)],
    ],
    kosongText: "Isi aset lancar di samping",
    basis: "jumlah",
  });
}

/* Emas: nisab diukur dengan BERAT (85 g), harga hanya untuk nilai rupiah */
function emas({ gram, harga }) {
  const nisab = NISAB.emasGram;
  const rows = [
    ["Emas dimiliki", gram ? `${gr(gram)} gram` : "—"],
    ["Nisab", `${nisab} gram`],
    ["Nilai emas", gram && harga ? rp(gram * harga) : "—"],
  ];
  const base = { rows, label: "Zakat Anda", computed: {}, canPay: false };

  if (!gram || !harga) {
    return {
      ...base,
      status: "kosong",
      statusText: !gram
        ? "Isi jumlah emas di samping"
        : "Isi harga emas per gram",
      progress: { pct: 0, text: "0% dari jumlah nisab" },
      amount: rp(0),
      formula: `${PERSEN} dari emas yang dimiliki`,
    };
  }
  const pct = Math.round((gram / nisab) * 100);
  const progress = { pct, text: `${pct}% dari jumlah nisab` };

  if (gram < nisab) {
    return {
      ...base,
      status: "belum",
      statusText: "Belum wajib zakat",
      progress,
      amount: rp(0),
      formula: `Belum mencapai ${nisab} gram`,
    };
  }
  const zakatGram = gram * KADAR;
  if (!harga) {
    return {
      ...base,
      status: "wajib",
      statusText: "Wajib zakat",
      progress,
      canPay: true,
      amount: `${gr(zakatGram)} gram emas`,
      formula: "Isi harga emas untuk nilai rupiah",
    };
  }
  return {
    ...base,
    status: "wajib",
    statusText: "Wajib zakat",
    progress,
    canPay: true,
    amount: rp(zakatGram * harga),
    formula: `${PERSEN} × ${gr(gram)} g × ${rp(harga)}`,
  };
}

export const CALC = { penghasilan, perusahaan, perdagangan, emas };
