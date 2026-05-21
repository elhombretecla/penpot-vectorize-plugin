import type { FineTuning } from "../presets";
import type { Store } from "./state";

interface SliderConfig {
  key: keyof Omit<FineTuning, "strokeMode">;
  label: string;
  min: number;
  max: number;
  step: number;
  hint: string;
}

const SLIDERS: SliderConfig[] = [
  { key: "colors", label: "Colors", min: 2, max: 32, step: 1, hint: "Palette size" },
  { key: "detail", label: "Detail", min: 0, max: 10, step: 1, hint: "Path precision" },
  { key: "smoothing", label: "Smoothing", min: 0, max: 5, step: 1, hint: "Blur radius" },
  { key: "ignoreSmall", label: "Ignore small", min: 0, max: 20, step: 1, hint: "Min path length" },
];

export function mountAdvancedPanel(root: HTMLElement, store: Store): void {
  root.innerHTML = `
    <details class="advanced">
      <summary class="advanced__summary">
        <span>Fine-tuning</span>
        <span class="advanced__hint">Custom preset only</span>
        <svg class="advanced__chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 9 L12 15 L18 9"/>
        </svg>
      </summary>
      <div class="advanced__body">
        ${SLIDERS.map(
          (s) => `
          <div class="slider-row" data-row="${s.key}">
            <div class="slider-row__head">
              <label class="slider-row__label" for="slider-${s.key}">${s.label}</label>
              <output class="slider-row__value" id="value-${s.key}">0</output>
            </div>
            <input
              type="range"
              id="slider-${s.key}"
              data-slider="${s.key}"
              min="${s.min}"
              max="${s.max}"
              step="${s.step}"
              class="slider-row__input"
            />
            <p class="slider-row__hint">${s.hint}</p>
          </div>
        `,
        ).join("")}
        <div class="toggle-row">
          <label class="toggle-row__label">
            <input type="checkbox" data-toggle="strokeMode" />
            <span>Stroke mode</span>
          </label>
          <p class="toggle-row__hint">Render outlines instead of filled regions</p>
        </div>
      </div>
    </details>
  `;

  const details = root.querySelector<HTMLDetailsElement>("details.advanced");
  if (details) {
    details.addEventListener("toggle", () => {
      store.set({ advancedOpen: details.open });
    });
  }

  root.addEventListener("input", (evt) => {
    const target = evt.target as HTMLInputElement;
    const sliderKey = target.dataset.slider as SliderConfig["key"] | undefined;
    if (sliderKey) {
      const value = Number(target.value);
      store.patch((s) => ({ fine: { ...s.fine, [sliderKey]: value }, result: null }));
      return;
    }
    const toggleKey = target.dataset.toggle;
    if (toggleKey === "strokeMode") {
      store.patch((s) => ({
        fine: { ...s.fine, strokeMode: target.checked },
        result: null,
      }));
    }
  });

  const section = root.closest<HTMLElement>(".app__section");

  store.subscribe((state) => {
    const isCustom = state.preset === "custom";
    root.hidden = !isCustom;
    if (section) section.hidden = !isCustom;
    if (!isCustom) return;

    if (details && details.open !== state.advancedOpen) {
      details.open = state.advancedOpen;
    }
    for (const s of SLIDERS) {
      const input = root.querySelector<HTMLInputElement>(`#slider-${s.key}`);
      const output = root.querySelector<HTMLOutputElement>(`#value-${s.key}`);
      const v = state.fine[s.key];
      if (input && input.value !== String(v)) input.value = String(v);
      if (output) output.textContent = String(v);
    }
    const toggle = root.querySelector<HTMLInputElement>('[data-toggle="strokeMode"]');
    if (toggle) toggle.checked = state.fine.strokeMode;
  });
}
