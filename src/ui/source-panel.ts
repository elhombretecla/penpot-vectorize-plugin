import type { Store } from "./state";

export function mountSourcePanel(root: HTMLElement, store: Store): void {
  store.subscribe((state) => {
    const sel = state.selection;
    if (!sel || (!sel.isImageShape && !sel.hasImageFill)) {
      root.innerHTML = renderEmpty(sel);
      return;
    }
    root.innerHTML = renderSelected(sel, state.thumbUrl);
  });
}

function renderEmpty(sel: ReturnType<Store["get"]>["selection"]): string {
  const reason = !sel
    ? "Select an image to start."
    : "This shape has no bitmap.";
  return `
    <div class="source-card source-card--empty">
      <span class="source-card__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2"/>
          <circle cx="9" cy="11" r="1.5"/>
          <path d="M3 17 L9 12 L14 16 L21 10"/>
        </svg>
      </span>
      <span class="source-card__hint">${reason}</span>
    </div>
  `;
}

function renderSelected(
  sel: NonNullable<ReturnType<Store["get"]>["selection"]>,
  thumbUrl: string | null,
): string {
  const safeName = escapeHtml(sel.name);
  const thumb = thumbUrl
    ? `<img alt="" src="${thumbUrl}" />`
    : `<span class="spinner" role="status" aria-label="Loading preview"></span>`;
  return `
    <div class="source-card source-card--filled">
      <div class="source-card__thumb" aria-hidden="true">${thumb}</div>
      <div class="source-card__body">
        <p class="source-card__title" title="${safeName}">${safeName}</p>
        <p class="source-card__meta">${Math.round(sel.width)} × ${Math.round(sel.height)} px</p>
      </div>
      <span class="badge">Bitmap</span>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[c];
  });
}
