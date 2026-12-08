const navOuter = document.getElementById("navOuter");
const navInner = document.getElementById("navInner");
const navBg = document.getElementById("navBg");
const links = document.querySelectorAll(".nav-link");
const sections = [...links].map((l) =>
  document.getElementById(l.dataset.target),
);
const STATE_CLASSES = ["text-gold", "text-krem", "text-biru-tua"];

function setColor(link, cls) {
  if (link.classList.contains(cls)) return; // tidak ada perubahan: lewati
  link.classList.remove(...STATE_CLASSES);
  link.classList.add(cls);
}

const getActiveIndex = () => {
  // section aktif = yang bagian atasnya sudah lewat 40% tinggi layar
  const line = window.innerHeight * 0.4;
  let active = -1;
  sections.forEach((sec, i) => {
    if (sec && sec.getBoundingClientRect().top <= line) active = i;
  });
  return active;
};

let isScrolled = null; // null = belum diatur

function updateLinks() {
  const activeIdx = isScrolled ? getActiveIndex() : -1;
  links.forEach((link, i) => {
    if (!isScrolled) setColor(link, "text-krem");
    else setColor(link, i === activeIdx ? "text-gold" : "text-biru-tua");
  });
}

// hanya dijalankan saat keadaan benar-benar berpindah
function applyScrolled(on) {
  navOuter.classList.toggle("px-6", on);
  navOuter.classList.toggle("px-0", !on);

  navBg.classList.toggle("opacity-100", on);
  navBg.classList.toggle("opacity-0", !on);

  navInner.classList.toggle("max-w-[680px]", on);
  navInner.classList.toggle("max-w-full", !on);
  navInner.classList.toggle("md:px-6", on);
  navInner.classList.toggle("md:px-12", !on);
  // navInner.classList.toggle("max-w-[1280px]", !on);

  // warna teks di luar menu (logo, hamburger)
  navInner.classList.toggle("text-biru-tua", on);
  navInner.classList.toggle("text-krem", !on);
}

const onScroll = () => {
  const y = window.scrollY;
  // histeresis: aktif setelah 24px, baru kembali setelah turun di bawah 4px,
  // supaya gulir kecil di sekitar batas tidak memicu animasi bolak-balik
  const next = isScrolled ? y > 4 : y > 24;

  if (next !== isScrolled) {
    isScrolled = next;
    applyScrolled(next);
  }
  updateLinks(); // section aktif bisa berganti saat menggulir
};

// klik menu desktop -> scroll halus ke section
links.forEach((link) => {
  link.addEventListener("click", () => goToSection(link.dataset.target));
});

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
onScroll();

/* ===== NAVIGASI ANTAR HALAMAN ===== */
const INDEX_URL = "index.html"; // ubah ke "/" kalau situs memakai URL tanpa .html
const isIndex = document.body.dataset.page === "index";

// di index: scroll halus. di halaman lain: pindah ke index.html lalu ke section tujuan
function goToSection(id) {
  if (isIndex)
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  else window.location.href = `${INDEX_URL}#${id}`;
}

/* ================= DRAWER (MOBILE) ================= */
const drawer = document.getElementById("drawer");
const burger = document.getElementById("navBurger");
const drawerClose = document.getElementById("drawerClose");
const drawerOverlay = document.getElementById("drawerOverlay");
const drawerLinks = document.querySelectorAll(".drawer-link");

function updateDrawerActive() {
  const idx = getActiveIndex();
  drawerLinks.forEach((l, i) =>
    l.setAttribute("data-active", String(i === idx)),
  );
}

function setDrawer(open) {
  drawer.dataset.open = String(open);
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
  document.body.style.overflow = open ? "hidden" : ""; // kunci scroll halaman

  if (open) {
    updateDrawerActive();
    drawerClose.focus({ preventScroll: true });
  } else {
    burger.focus({ preventScroll: true });
  }
}

burger.addEventListener("click", () => setDrawer(true));
drawerClose.addEventListener("click", () => setDrawer(false));
drawerOverlay.addEventListener("click", () => setDrawer(false));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && drawer.dataset.open === "true") setDrawer(false);
});

// klik menu -> tutup drawer lalu scroll halus
drawerLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    setDrawer(false); // sebelumnya: closeDrawer(false)
    if (!isIndex) return; // halaman lain: biarkan href="index.html#..." yang bekerja
    e.preventDefault();
    goToSection(link.dataset.target);
  });
});

// layar melebar ke desktop saat drawer terbuka: tutup supaya scroll tidak terkunci
window.matchMedia("(min-width: 768px)").addEventListener("change", (e) => {
  if (e.matches && drawer.dataset.open === "true") setDrawer(false);
});
