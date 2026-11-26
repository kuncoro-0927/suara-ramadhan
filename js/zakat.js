import { $ } from "./utils.js";
import { SALURKAN_URL, NISAB } from "./zakat-config.js";
import { CALC, defaults, rp } from "./zakat-calc.js";
import { initSelects, refreshSelect } from "./select.js";

const MAX_DIGITS = 13;
const TABS = ["penghasilan", "perusahaan", "perdagangan", "emas"];
const MSG_AWAL = "Isi data lalu tekan “Hitung zakat”";
const MSG_UBAH = "Data berubah, tekan “Hitung zakat” lagi";

// Isi kotak "Ketentuan" di keadaan awal, per tab
const INFO = {
  penghasilan: [
    ["Nisab", rp(NISAB.penghasilanBulan) + " / bulan"],
    ["Kadar", "2,5%"],
    ["Haul", "Tanpa haul"],
  ],
  perusahaan: [
    ["Nisab", rp(NISAB.rupiahTahun) + " / tahun"],
    ["Kadar", "2,5%"],
    ["Haul", "1 tahun"],
  ],
  perdagangan: [
    ["Nisab", rp(NISAB.rupiahTahun) + " / tahun"],
    ["Kadar", "2,5%"],
    ["Haul", "1 tahun"],
  ],
  emas: [
    ["Nisab", NISAB.emasGram + " gram"],
    ["Kadar", "2,5%"],
    ["Haul", "1 tahun"],
  ],
};

// Contoh: nilainya dihitung lewat CALC, jadi hasilnya selalu sama dengan kalkulatornya
const EXAMPLES = {
  penghasilan: { gaji: 10_000_000 },
  perusahaan: { jenis: "industri", aktiva: 500_000_000, pasiva: 200_000_000 },
  perdagangan: { aset: 200_000_000, laba: 50_000_000 },
  emas: { gram: 100 },
};
const EX_TEXT = {
  penghasilan: (e) => `Gaji ${rp(e.gaji)} per bulan`,
  perusahaan: (e) =>
    `Aktiva lancar ${rp(e.aktiva)}, pasiva lancar ${rp(e.pasiva)}`,
  perdagangan: (e) => `Aset lancar ${rp(e.aset)}, laba ${rp(e.laba)}`,
  emas: (e) => `Emas ${e.gram} gram`,
};
// calculated: tab mana saja yang hasilnya sedang ditampilkan
const state = { tab: "penghasilan", values: defaults(), calculated: {} };
const vals = () => state.values[state.tab];

const tabBtns = [...document.querySelectorAll("[data-tab]")];
const panels = [...document.querySelectorAll("[data-panel]")];
const activePanel = () => document.querySelector(`[data-panel="${state.tab}"]`);

const fmtInt = (n) => (n ? n.toLocaleString("id-ID") : "");
const fmtDec = (n) => (n ? String(n).replace(".", ",") : "");

/* ================= PARSER INPUT ================= */
function parseMoney(el) {
  const caret = el.selectionStart ?? el.value.length;
  const digitsBefore = el.value.slice(0, caret).replace(/\D/g, "").length;
  const n = Number(el.value.replace(/\D/g, "").slice(0, MAX_DIGITS)) || 0;
  el.value = fmtInt(n);

  let pos = 0,
    count = 0; // kursor tetap di tempat setelah titik ribuan
  while (pos < el.value.length && count < digitsBefore) {
    if (/\d/.test(el.value[pos])) count++;
    pos++;
  }
  el.setSelectionRange(pos, pos);
  return n;
}

function parseDecimal(el) {
  let s = el.value.replace(/[^\d,]/g, "");
  const i = s.indexOf(",");
  if (i !== -1)
    s =
      s.slice(0, i + 1) +
      s
        .slice(i + 1)
        .replace(/,/g, "")
        .slice(0, 3);
  s = s.replace(/^0+(?=\d)/, "");
  el.value = s;
  return Number(s.replace(",", ".")) || 0;
}

/* ================= SINKRONKAN PANEL DENGAN STATE ================= */
function syncPanel() {
  const panel = activePanel();
  const v = vals();

  panel.querySelectorAll("[data-key]").forEach((el) => {
    const val = v[el.dataset.key];
    el.value =
      el.dataset.type === "decimal"
        ? fmtDec(val)
        : el.dataset.type === "select"
          ? val
          : fmtInt(val);
    if (el.dataset.type === "select")
      refreshSelect(el.closest("[data-select]"));
  });

  // data-show-if="kunci=nilai": tampil hanya bila cocok (mis. jenis=industri)
  panel.querySelectorAll("[data-show-if]").forEach((el) => {
    const [k, want] = el.dataset.showIf.split("=");
    el.hidden = v[k] !== want;
  });
}

/* ================= KARTU HASIL ================= */
const rowTpl = $("tpl-row");

// kolom "Jumlah" (hitung otomatis) selalu ikut berubah saat mengetik
function updateComputed(r) {
  activePanel()
    .querySelectorAll("[data-computed]")
    .forEach((el) => {
      el.textContent = r.computed?.[el.dataset.computed] ?? "0";
    });
}

function setPay(enabled) {
  const pay = $("zk-pay");
  pay.href = enabled ? SALURKAN_URL : "#";
  pay.setAttribute("aria-disabled", String(!enabled));
  pay.tabIndex = enabled ? 0 : -1;
}

function renderIdleInfo() {
  const frag = document.createDocumentFragment();
  INFO[state.tab].forEach(([k, val]) => {
    const n = rowTpl.content.firstElementChild.cloneNode(true);
    n.querySelector('[data-f="k"]').textContent = k;
    n.querySelector('[data-f="v"]').textContent = val;
    frag.appendChild(n);
  });
  $("zk-info").replaceChildren(frag);

  const ex = { ...defaults()[state.tab], ...EXAMPLES[state.tab] };
  $("zk-example-text").textContent =
    `${EX_TEXT[state.tab](ex)} → zakat ${CALC[state.tab](ex).amount}`;
}

function showIdle(msg) {
  $("zk-result").dataset.status = "kosong";
  $("zk-idle").hidden = false;
  $("zk-content").hidden = true;
  $("zk-pay-wrap").hidden = true;
  $("zk-idle-msg").textContent = msg;
  renderIdleInfo();
  setPay(false);
}

function showResult(r) {
  $("zk-idle").hidden = true;
  $("zk-content").hidden = false;
  $("zk-pay-wrap").hidden = false;

  const frag = document.createDocumentFragment();
  r.rows.forEach(([k, val]) => {
    const n = rowTpl.content.firstElementChild.cloneNode(true);
    n.querySelector('[data-f="k"]').textContent = k;
    n.querySelector('[data-f="v"]').textContent = val;
    frag.appendChild(n);
  });
  $("zk-rows").replaceChildren(frag);

  $("zk-result").dataset.status = r.status; // kosong | belum | wajib

  $("zk-progress").hidden = !r.progress;
  if (r.progress) {
    $("zk-bar").style.width = Math.min(100, r.progress.pct) + "%";
    $("zk-progress-text").textContent = r.progress.text;
  }

  $("zk-status").textContent = r.statusText;
  $("zk-label").textContent = r.label;
  $("zk-amount").textContent = r.amount;
  $("zk-formula").textContent = r.formula;
  setPay(r.canPay);
}

// dipanggil saat pindah tab / reset: tampilkan hasil tab ini bila sudah dihitung
function renderCurrent() {
  const r = CALC[state.tab](vals());
  updateComputed(r);
  if (state.calculated[state.tab]) showResult(r);
  else showIdle(MSG_AWAL);
}

/* ================= TAB ================= */
function setTab(tab) {
  if (!TABS.includes(tab)) return;
  state.tab = tab;

  tabBtns.forEach((b) =>
    b.setAttribute("aria-selected", String(b.dataset.tab === tab)),
  );
  panels.forEach((p) => (p.hidden = p.dataset.panel !== tab));

  syncPanel();
  renderCurrent();
}

$("zk-tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  setTab(b.dataset.tab);
  history.replaceState(null, "", "#hitung-" + b.dataset.tab); // tanpa loncat halaman
});

/* ================= EVENT FORM ================= */
const form = $("zk-form");

// isian berubah: perbarui kolom Jumlah, dan hasil lama dibatalkan
function onEdit() {
  updateComputed(CALC[state.tab](vals()));
  if (state.calculated[state.tab]) {
    state.calculated[state.tab] = false;
    showIdle(MSG_UBAH);
  }
}

form.addEventListener("input", (e) => {
  const el = e.target;
  const key = el.dataset.key;
  if (!key) return;

  switch (el.dataset.type) {
    case "money":
      vals()[key] = parseMoney(el);
      break;
    case "decimal":
      vals()[key] = parseDecimal(el);
      break;
    case "select":
      vals()[key] = el.value;
      syncPanel(); // tampilkan kolom sesuai pilihan (Industri / Jasa)
      break;
  }
  onEdit();
});

// tombol "Hitung zakat" atau Enter
function calculate(focusEmpty = false) {
  const r = CALC[state.tab](vals());

  if (r.status === "kosong") {
    // belum ada yang diisi
    state.calculated[state.tab] = false;
    showIdle(r.statusText);
    if (focusEmpty) {
      [...activePanel().querySelectorAll("input[data-key]")]
        .find((i) => !i.value && i.offsetParent !== null)
        ?.focus();
    }
    return;
  }

  state.calculated[state.tab] = true;
  showResult(r);

  // di layar kecil kartu hasil ada di bawah formulir
  if (window.matchMedia("(max-width: 1023px)").matches) {
    $("zk-result").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  calculate(true);
});

$("zk-example").addEventListener("click", () => {
  state.values[state.tab] = {
    ...defaults()[state.tab],
    ...EXAMPLES[state.tab],
  };
  syncPanel();
  updateComputed(CALC[state.tab](vals()));
  calculate();
});

form.addEventListener("click", (e) => {
  if (!e.target.closest("[data-reset]")) return;
  state.values[state.tab] = defaults()[state.tab];
  state.calculated[state.tab] = false;
  syncPanel();
  renderCurrent();
});

/* ================= LINK DARI HERO ================= */
/* ================= LINK KE TAB (header, hero, dan sebagainya) ================= */
function goTab(tab, scroll = true) {
  setTab(tab);
  history.replaceState(null, "", "#hitung-" + tab);
  if (scroll) $("hitung")?.scrollIntoView({ behavior: "smooth" });
}

// klik tautan mana pun yang mengarah ke #hitung-xxx
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#hitung-"]');
  if (!a) return;
  const tab = a.getAttribute("href").slice("#hitung-".length);
  if (!TABS.includes(tab)) return;
  e.preventDefault();
  goTab(tab);
});

// dibuka langsung lewat alamat (…#hitung-emas) atau tombol Back
function fromHash(scroll) {
  const tab = location.hash.slice("#hitung-".length);
  if (!location.hash.startsWith("#hitung-") || !TABS.includes(tab)) return;
  setTab(tab);
  if (scroll) $("hitung")?.scrollIntoView({ behavior: "smooth" });
}
window.addEventListener("hashchange", () => fromHash(true));
/* ================= INIT ================= */
initSelects();
setTab("penghasilan");
fromHash(true);
