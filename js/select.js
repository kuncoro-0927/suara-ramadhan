const parts = (wrap) => ({
  input: wrap.querySelector('input[type="hidden"]'),
  trigger: wrap.querySelector("[data-select-trigger]"),
  label: wrap.querySelector("[data-select-label]"),
  list: wrap.querySelector("[data-select-list]"),
  options: [...wrap.querySelectorAll('[role="option"]')],
});

// samakan tampilan dengan nilai input (dipanggil juga saat Reset / ganti tab)
export function refreshSelect(wrap) {
  if (!wrap) return;
  const { input, label, options } = parts(wrap);
  options.forEach((o) => {
    const on = o.dataset.value === input.value;
    o.setAttribute("aria-selected", String(on));
    if (on) label.textContent = o.querySelector("[data-opt-label]").textContent;
  });
}

function setActive(wrap, opt) {
  const { options, trigger } = parts(wrap);
  options.forEach((o) => o.removeAttribute("data-active"));
  if (!opt) return trigger.removeAttribute("aria-activedescendant");
  opt.dataset.active = "true";
  trigger.setAttribute("aria-activedescendant", opt.id);
  opt.scrollIntoView({ block: "nearest" });
}

function setOpen(wrap, open) {
  const { trigger, list, options } = parts(wrap);
  list.hidden = !open;
  trigger.setAttribute("aria-expanded", String(open));
  if (open) {
    setActive(
      wrap,
      options.find((o) => o.getAttribute("aria-selected") === "true") ??
        options[0],
    );
  } else {
    setActive(wrap, null);
  }
}

function choose(wrap, opt) {
  const { input, trigger } = parts(wrap);
  const changed = input.value !== opt.dataset.value;
  input.value = opt.dataset.value;
  refreshSelect(wrap);
  setOpen(wrap, false);
  trigger.focus();
  // memberi tahu form (zakat.js mendengarkan event "input")
  if (changed) input.dispatchEvent(new Event("input", { bubbles: true }));
}

function setup(wrap) {
  const { input, trigger, list, options } = parts(wrap);
  options.forEach((o, i) => (o.id ||= `${input.id}-opt-${i}`));
  refreshSelect(wrap);

  trigger.addEventListener("click", () => setOpen(wrap, list.hidden));

  list.addEventListener("click", (e) => {
    const opt = e.target.closest('[role="option"]');
    if (opt) choose(wrap, opt);
  });
  list.addEventListener("mouseover", (e) => {
    const opt = e.target.closest('[role="option"]');
    if (opt) setActive(wrap, opt);
  });

  trigger.addEventListener("keydown", (e) => {
    const open = !list.hidden;
    const cur = options.findIndex((o) => o.dataset.active === "true");

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(wrap, true);
      const next =
        e.key === "ArrowDown"
          ? Math.min(cur + 1, options.length - 1)
          : Math.max(cur - 1, 0);
      setActive(wrap, options[next]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open && options[cur]) choose(wrap, options[cur]);
      else setOpen(wrap, true);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(wrap, false);
    } else if (e.key === "Tab" && open) {
      setOpen(wrap, false);
    }
  });
}

export function initSelects() {
  document.querySelectorAll("[data-select]").forEach(setup);

  // klik di luar menutup
  document.addEventListener("click", (e) => {
    document.querySelectorAll("[data-select]").forEach((wrap) => {
      if (!wrap.contains(e.target)) setOpen(wrap, false);
    });
  });
}
