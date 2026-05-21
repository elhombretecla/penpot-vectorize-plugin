import "./style.css";
import type { PluginToUi, Theme, UiToPlugin } from "./messages";
import { buildOptions } from "./presets";
import { computeExportScale, decodePng } from "./png-decode";
import { vectorize } from "./vectorizer";
import { createInitialState, Store, type AppState } from "./ui/state";
import { mountSourcePanel } from "./ui/source-panel";
import { mountPresetChips } from "./ui/preset-chips";
import { mountAdvancedPanel } from "./ui/advanced-panel";
import { mountPreviewPanel } from "./ui/preview-panel";
import { mountActionBar } from "./ui/action-bar";

const initialTheme: Theme =
  (new URLSearchParams(window.location.search).get("theme") as Theme) ?? "light";
document.body.dataset.theme = initialTheme;

const store = new Store(createInitialState(initialTheme));

const sourceRoot = document.getElementById("source-panel")!;
const presetRoot = document.getElementById("preset-chips")!;
const advancedRoot = document.getElementById("advanced-panel")!;
const previewRoot = document.getElementById("preview-panel")!;
const actionRoot = document.getElementById("action-bar")!;
const statusEl = document.querySelector<HTMLElement>("[data-status]");

mountSourcePanel(sourceRoot, store);
mountPresetChips(presetRoot, store);
mountAdvancedPanel(advancedRoot, store);
mountPreviewPanel(previewRoot, store);
mountActionBar(actionRoot, store, {
  onVectorize: requestVectorize,
  onInsert: requestInsert,
});

store.subscribe((state) => {
  document.body.dataset.theme = state.theme;
  if (!statusEl) return;
  const message = describeStatus(state.status);
  if (!message) {
    statusEl.hidden = true;
    statusEl.textContent = "";
    statusEl.classList.remove("app__status--error");
    return;
  }
  statusEl.hidden = false;
  statusEl.textContent = message;
  statusEl.classList.toggle("app__status--error", state.status.kind === "error");
});

function describeStatus(status: AppState["status"]): string | null {
  switch (status.kind) {
    case "exporting":
      return "Exporting bitmap from canvas…";
    case "decoding":
      return "Decoding image…";
    case "tracing":
      return "Tracing paths… this may take a few seconds.";
    case "inserting":
      return "Inserting SVG into the canvas…";
    case "ready":
      return "Tracing complete. Review and insert.";
    case "error":
      return status.message;
    case "idle":
    default:
      return null;
  }
}

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function requestVectorize(): void {
  const { selection } = store.get();
  if (!selection) return;
  if (!selection.isImageShape && !selection.hasImageFill) return;

  const scaleInfo = computeExportScale(selection.width, selection.height);
  const requestId = uid();

  store.set({
    status: { kind: "exporting", requestId },
    result: null,
    originalPreview: null,
    downscaleNotice: {
      active: scaleInfo.downscaled,
      targetMax: scaleInfo.targetMax,
    },
  });

  const msg: UiToPlugin = {
    type: "request-export",
    shapeId: selection.shapeId,
    scale: scaleInfo.scale,
    requestId,
  };
  parent.postMessage(msg, "*");
}

async function handleImageData(
  payload: Extract<PluginToUi, { type: "image-data" }>,
): Promise<void> {
  const current = store.get().status;
  if (current.kind !== "exporting" || current.requestId !== payload.requestId) {
    return;
  }

  store.set({
    status: { kind: "decoding", requestId: payload.requestId },
    sourceMeta: {
      originX: payload.originX,
      originY: payload.originY,
      width: payload.width,
      height: payload.height,
      rotation: payload.rotation,
      flipX: payload.flipX,
      flipY: payload.flipY,
    },
  });

  try {
    const decoded = await decodePng(payload.bytes, payload.mimeType);
    if (currentRequestId() !== payload.requestId) return;

    store.set({
      status: { kind: "tracing", requestId: payload.requestId },
      originalPreview: decoded.dataUrl,
    });

    const { preset, fine } = store.get();
    const options = buildOptions(preset, fine);
    const result = await vectorize(decoded.imageData, options);
    if (currentRequestId() !== payload.requestId) return;

    if (!result.svg || result.pathCount === 0) {
      store.set({
        status: {
          kind: "error",
          message:
            "Couldn't extract paths. Try the Photo preset or increase detail.",
        },
        result: null,
      });
      return;
    }

    store.set({
      status: { kind: "ready", requestId: payload.requestId },
      result,
    });
  } catch (err) {
    store.set({
      status: {
        kind: "error",
        message: err instanceof Error ? err.message : "Vectorization failed",
      },
    });
  }
}

function currentRequestId(): string | null {
  const status = store.get().status;
  if ("requestId" in status) return status.requestId;
  return null;
}

function requestInsert(): void {
  const state = store.get();
  if (!state.result || !state.selection) return;
  const meta = state.sourceMeta;
  if (!meta) return;

  const requestId = uid();
  store.set({ status: { kind: "inserting", requestId }, insertMenuOpen: false });

  const msg: UiToPlugin = {
    type: "insert-svg",
    svg: state.result.svg,
    mode: state.insertMode,
    originalShapeId: state.selection.shapeId,
    originX: meta.originX,
    originY: meta.originY,
    width: meta.width,
    height: meta.height,
    rotation: meta.rotation,
    requestId,
  };
  parent.postMessage(msg, "*");
}

window.addEventListener("message", (event) => {
  const data = event.data as PluginToUi;
  if (!data || typeof data !== "object" || data.source !== "penpot") return;

  if (data.type === "theme") {
    store.set({ theme: data.theme });
    return;
  }

  if (data.type === "selection") {
    store.patch((s) => {
      const sameShape =
        !!data.payload &&
        !!s.selection &&
        data.payload.shapeId === s.selection.shapeId;
      if (!sameShape && s.thumbUrl) URL.revokeObjectURL(s.thumbUrl);
      return {
        selection: data.payload,
        thumbUrl: sameShape ? s.thumbUrl : null,
        result: sameShape ? s.result : null,
        originalPreview: sameShape ? s.originalPreview : null,
        status: { kind: "idle" },
      };
    });
    return;
  }

  if (data.type === "thumb") {
    store.patch((s) => {
      if (!s.selection || s.selection.shapeId !== data.shapeId) return {};
      if (s.thumbUrl) URL.revokeObjectURL(s.thumbUrl);
      const blob = new Blob([data.bytes], { type: "image/png" });
      return { thumbUrl: URL.createObjectURL(blob) };
    });
    return;
  }

  if (data.type === "image-data") {
    void handleImageData(data);
    return;
  }

  if (data.type === "export-error") {
    store.set({
      status: { kind: "error", message: `Export failed: ${data.message}` },
    });
    return;
  }

  if (data.type === "insert-done") {
    store.set({ status: { kind: "ready", requestId: data.requestId } });
    return;
  }

  if (data.type === "insert-error") {
    store.set({
      status: { kind: "error", message: data.message },
    });
  }
});
