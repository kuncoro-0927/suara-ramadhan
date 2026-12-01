import { $, pad, nowInTz, TZ_LABEL } from "./utils.js";
import { getHari } from "./api.js";
import { getSavedLocation, onLocationChange } from "./location.js";

const HIDE_KEY = "berbuka-hidden";

const fab = $("bk-fab");
if (fab) init();

function init() {
  const toggle = $("bk-toggle");
  const panel = $("bk-panel");
  let timer = null;
  let reqId = 0;
  let plan = null; // { loc, tz, events: [{ name, time }] }
  let ready = false; // jadwal sudah termuat
  let heroInView = !!document.querySelector("[data-bk-watch]"); // awal: anggap hero terlihat, supaya tidak berkedip
  let footerInView = false;
  const clean = (s) => String(s).split(" ")[0];

  // "Sembunyikan" berlaku selama tab ini terbuka; tab baru memunculkannya lagi
  const readHidden = () => {
    try {
      return sessionStorage.getItem(HIDE_KEY) === "1";
    } catch {
      return false;
    }
  };
  let hidden = readHidden();

  /* ===== tampilan: hanya mengubah atribut ===== */
  function setPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  // tampil bila jadwal siap, hero tidak terlihat, footer tidak menutupi, dan tidak disembunyikan
  function applyVisible() {
    const show = ready && !heroInView && !footerInView && !hidden;
    fab.hidden = !show;
    if (!show) setPanel(false);
  }
  const hhmm = (d, tz) =>
    `${pad(d.getHours())}.${pad(d.getMinutes())} ${TZ_LABEL[tz] ?? ""}`.trim();

  /* ===== hitung mundur ===== */
  function tick() {
    if (!plan) return;
    const now = nowInTz(plan.tz);
    const next = plan.events.find((e) => e.time > now);
    if (!next) return load(plan.loc); // hari berganti: muat jadwal baru

    $("bk-label").textContent = `menuju ${next.name}`;
    const s = Math.floor((next.time - now) / 1000);
    $("bk-time").textContent =
      `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  }

  /* ===== muat jadwal untuk lokasi ===== */
  async function load(loc) {
    clearInterval(timer);
    const myReq = ++reqId;
    plan = null;
    ready = false;
    applyVisible();
    if (hidden) return; // sedang disembunyikan: tidak perlu memuat jadwal

    const tz = loc.tz ?? "Asia/Jakarta";
    try {
      const [d0, d1] = await Promise.all([getHari(loc, 0), getHari(loc, 1)]);
      if (myReq !== reqId) return; // lokasi sudah diganti

      const at = (days, str) => {
        const t = nowInTz(tz);
        t.setDate(t.getDate() + days);
        const [h, m] = clean(str).split(":").map(Number);
        t.setHours(h, m, 0, 0);
        return t;
      };
      const imsak = at(0, d0.imsak);
      const maghrib = at(0, d0.maghrib);

      plan = {
        loc,
        tz,
        events: [
          { name: "imsak", time: imsak },
          { name: "maghrib", time: maghrib },
          { name: "imsak", time: at(1, d1.imsak) }, // setelah Maghrib: Imsak besok
        ],
      };

      $("bk-imsak").textContent = hhmm(imsak, tz);
      $("bk-maghrib").textContent = hhmm(maghrib, tz);
      $("bk-loc").textContent = loc.name;

      tick();
      if (!plan) return; // tick bisa memicu muat ulang
      ready = true;
      applyVisible();
      timer = setInterval(tick, 1000);
    } catch (err) {
      console.error(err); // jadwal gagal dimuat: tombol tetap tersembunyi
    }
  }

  /* ===== interaksi ===== */
  toggle.addEventListener("click", () => setPanel(panel.hidden));
  $("bk-close").addEventListener("click", () => setPanel(false));
  $("bk-hide").addEventListener("click", () => {
    try {
      sessionStorage.setItem(HIDE_KEY, "1");
    } catch {}
    hidden = true;
    clearInterval(timer);
    applyVisible();
  });
  document.addEventListener("click", (e) => {
    if (!fab.contains(e.target)) setPanel(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setPanel(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  }); // sinkron setelah tab kembali aktif

  /* ===== INIT ===== */
  const watch = document.querySelector("[data-bk-watch]");
  if (watch) {
    new IntersectionObserver(
      ([entry]) => {
        heroInView = entry.isIntersecting;
        applyVisible();
      },
      // hero dianggap "sudah pergi" saat tersisa ±120px di atas layar
      { rootMargin: "-120px 0px 0px 0px" },
    ).observe(watch);
  }

  const footer = document.querySelector("[data-bk-footer]");
  if (footer) {
    new IntersectionObserver(
      ([entry]) => {
        footerInView = entry.isIntersecting;
        applyVisible();
      },

      { rootMargin: "0px 0px -72px 0px" },
    ).observe(footer);
  }

  onLocationChange(load);
  const saved = getSavedLocation();
  if (saved) load(saved);
}
