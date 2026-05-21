import { PRESET_LIST, type PresetId } from "../presets";
import type { Store } from "./state";

export function mountPresetChips(root: HTMLElement, store: Store): void {
  root.innerHTML = `<div class="preset-grid">${PRESET_LIST.map(
    (p) => `
      <button
        type="button"
        class="preset-chip"
        data-preset="${p.id}"
        aria-pressed="false"
        title="${p.description}"
      >
        <span class="preset-chip__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22">${p.icon}</svg>
        </span>
        <span class="preset-chip__label">${p.label}</span>
        <span class="preset-chip__desc">${p.description}</span>
      </button>
    `,
  ).join("")}</div>`;

  root.addEventListener("click", (evt) => {
    const btn = (evt.target as HTMLElement).closest<HTMLButtonElement>("[data-preset]");
    if (!btn) return;
    const preset = btn.dataset.preset as PresetId;
    store.patch((s) => ({
      preset,
      advancedOpen: preset === "custom" ? true : s.advancedOpen,
      result: null,
    }));
  });

  store.subscribe((state) => {
    for (const btn of root.querySelectorAll<HTMLButtonElement>("[data-preset]")) {
      const active = btn.dataset.preset === state.preset;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("preset-chip--active", active);
    }
  });
}
