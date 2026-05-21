import type { PreviewTab, Store } from "./state";

export function mountPreviewPanel(root: HTMLElement, store: Store): void {
  root.innerHTML = `
    <div class="preview">
      <div class="preview__tabs" role="tablist">
        <button type="button" role="tab" data-tab="original" class="preview__tab">Original</button>
        <button type="button" role="tab" data-tab="vector" class="preview__tab">Vector</button>
        <button type="button" role="tab" data-tab="split" class="preview__tab">Split</button>
      </div>
      <div class="preview__stage" data-stage>
        <div class="preview__empty" data-empty>
          <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 26 L12 12 L18 20 L22 14 L28 26 Z"/>
            <circle cx="22" cy="8" r="2"/>
          </svg>
          <p>Run vectorize to see the preview</p>
        </div>
        <div class="preview__pane preview__pane--original" data-pane="original"></div>
        <div class="preview__pane preview__pane--vector" data-pane="vector"></div>
        <div class="preview__divider" data-divider aria-hidden="true"></div>
      </div>
      <div class="preview__stats" data-stats>
        <span data-stat="paths">— paths</span>
        <span data-stat="colors">— colors</span>
        <span data-stat="size">— KB</span>
      </div>
      <div class="preview__notice" data-notice hidden></div>
    </div>
  `;

  root.querySelector(".preview__tabs")?.addEventListener("click", (evt) => {
    const btn = (evt.target as HTMLElement).closest<HTMLButtonElement>("[data-tab]");
    if (!btn) return;
    const tab = btn.dataset.tab as PreviewTab;
    store.set({ previewTab: tab });
  });

  store.subscribe((state) => {
    const stage = root.querySelector<HTMLElement>("[data-stage]");
    const empty = root.querySelector<HTMLElement>("[data-empty]");
    const origPane = root.querySelector<HTMLElement>('[data-pane="original"]');
    const vecPane = root.querySelector<HTMLElement>('[data-pane="vector"]');
    const stats = root.querySelector<HTMLElement>("[data-stats]");
    const notice = root.querySelector<HTMLElement>("[data-notice]");

    for (const btn of root.querySelectorAll<HTMLButtonElement>("[data-tab]")) {
      const active = btn.dataset.tab === state.previewTab;
      btn.classList.toggle("preview__tab--active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    }

    const hasContent = !!state.result && !!state.originalPreview;
    if (!hasContent) {
      stage?.setAttribute("data-mode", "empty");
      if (empty) empty.hidden = false;
      if (origPane) {
        origPane.innerHTML = "";
        delete origPane.dataset.src;
      }
      if (vecPane) {
        vecPane.innerHTML = "";
        delete vecPane.dataset.svgRev;
      }
      if (stats) {
        stats.querySelector('[data-stat="paths"]')!.textContent = "— paths";
        stats.querySelector('[data-stat="colors"]')!.textContent = "— colors";
        stats.querySelector('[data-stat="size"]')!.textContent = "— KB";
      }
    } else if (state.result && state.originalPreview) {
      stage?.setAttribute("data-mode", state.previewTab);
      if (empty) empty.hidden = true;
      if (origPane && origPane.dataset.src !== state.originalPreview) {
        origPane.innerHTML = `<img alt="Original bitmap" src="${state.originalPreview}" />`;
        origPane.dataset.src = state.originalPreview;
      }
      const svgRev = `${state.result.pathCount}:${state.result.byteSize}:${state.result.colorCount}`;
      if (vecPane && vecPane.dataset.svgRev !== svgRev) {
        vecPane.innerHTML = state.result.svg;
        vecPane.dataset.svgRev = svgRev;
        const svgEl = vecPane.querySelector("svg");
        if (svgEl) {
          svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
          svgEl.style.width = "100%";
          svgEl.style.height = "100%";
        }
      }
      if (stats) {
        stats.querySelector('[data-stat="paths"]')!.textContent =
          `${state.result.pathCount} paths`;
        stats.querySelector('[data-stat="colors"]')!.textContent =
          `${state.result.colorCount} colors`;
        stats.querySelector('[data-stat="size"]')!.textContent =
          `${(state.result.byteSize / 1024).toFixed(1)} KB`;
      }
    }

    if (notice) {
      if (state.downscaleNotice.active) {
        notice.hidden = false;
        notice.textContent = `Tracing at reduced resolution (${state.downscaleNotice.targetMax} px max) for performance.`;
      } else {
        notice.hidden = true;
        notice.textContent = "";
      }
    }
  });
}
