import type { InsertMode } from "../messages";
import type { Store } from "./state";

const MODE_LABELS: Record<InsertMode, string> = {
  "next-to": "Place next to",
  replace: "Replace original",
  "on-top": "On top of original",
};

interface ActionHandlers {
  onVectorize: () => void;
  onInsert: () => void;
}

export function mountActionBar(
  root: HTMLElement,
  store: Store,
  handlers: ActionHandlers,
): void {
  root.innerHTML = `
    <div class="action-bar">
      <div class="action-bar__primary">
        <button type="button" data-action="vectorize" data-appearance="primary" class="action-bar__main">
          <span data-label>Vectorize</span>
        </button>
      </div>
      <div class="action-bar__insert" data-insert hidden>
        <button type="button" data-action="insert" data-appearance="primary" class="action-bar__insert-main">
          <span data-insert-label>Insert · Place next to</span>
        </button>
        <button
          type="button"
          data-action="open-menu"
          data-appearance="primary"
          class="action-bar__insert-arrow"
          aria-haspopup="menu"
          aria-expanded="false"
          aria-label="Choose insert mode"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 9 L12 15 L18 9"/>
          </svg>
        </button>
        <ul class="action-bar__menu" role="menu" data-menu hidden>
          ${(Object.keys(MODE_LABELS) as InsertMode[])
            .map(
              (m) => `
            <li role="menuitem" data-mode="${m}">
              <span class="action-bar__menu-label">${MODE_LABELS[m]}</span>
              <span class="action-bar__menu-desc">${describe(m)}</span>
            </li>
          `,
            )
            .join("")}
        </ul>
      </div>
    </div>
  `;

  root.addEventListener("click", (evt) => {
    const target = evt.target as HTMLElement;
    const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
    const modeItem = target.closest<HTMLElement>("[data-mode]");

    if (modeItem) {
      const mode = modeItem.dataset.mode as InsertMode;
      store.set({ insertMode: mode, insertMenuOpen: false });
      return;
    }

    if (action === "vectorize") {
      handlers.onVectorize();
    } else if (action === "insert") {
      handlers.onInsert();
    } else if (action === "open-menu") {
      store.patch((s) => ({ insertMenuOpen: !s.insertMenuOpen }));
    }
  });

  document.addEventListener("click", (evt) => {
    if (!root.contains(evt.target as Node)) {
      store.patch((s) => (s.insertMenuOpen ? { insertMenuOpen: false } : {}));
    }
  });

  store.subscribe((state) => {
    const primary = root.querySelector<HTMLButtonElement>('[data-action="vectorize"]');
    const insertContainer = root.querySelector<HTMLElement>("[data-insert]");
    const insertBtn = root.querySelector<HTMLButtonElement>('[data-action="insert"]');
    const insertLabel = root.querySelector<HTMLElement>("[data-insert-label]");
    const primaryLabel = root.querySelector<HTMLElement>("[data-label]");
    const arrow = root.querySelector<HTMLButtonElement>('[data-action="open-menu"]');
    const menu = root.querySelector<HTMLElement>("[data-menu]");

    const sel = state.selection;
    const canVectorize =
      !!sel && (sel.isImageShape || sel.hasImageFill) && state.status.kind !== "exporting" &&
      state.status.kind !== "decoding" && state.status.kind !== "tracing";

    if (primary) primary.disabled = !canVectorize;

    if (primaryLabel) {
      if (state.status.kind === "exporting") primaryLabel.textContent = "Exporting…";
      else if (state.status.kind === "decoding") primaryLabel.textContent = "Decoding…";
      else if (state.status.kind === "tracing") primaryLabel.textContent = "Tracing…";
      else primaryLabel.textContent = state.result ? "Re-vectorize" : "Vectorize";
    }

    const hasResult = !!state.result;
    if (insertContainer) insertContainer.hidden = !hasResult;
    if (insertLabel)
      insertLabel.textContent =
        state.status.kind === "inserting"
          ? "Inserting…"
          : `Insert · ${MODE_LABELS[state.insertMode]}`;
    if (insertBtn)
      insertBtn.disabled = state.status.kind === "inserting" || !hasResult;
    if (arrow) {
      arrow.setAttribute(
        "aria-expanded",
        state.insertMenuOpen ? "true" : "false",
      );
    }
    if (menu) {
      menu.hidden = !state.insertMenuOpen;
      for (const li of menu.querySelectorAll<HTMLElement>("[data-mode]")) {
        li.classList.toggle(
          "action-bar__menu-item--active",
          li.dataset.mode === state.insertMode,
        );
      }
    }
  });
}

function describe(mode: InsertMode): string {
  if (mode === "next-to") return "Keeps original, places SVG to the right";
  if (mode === "replace") return "Removes the original bitmap";
  return "Stacks SVG over the original";
}
