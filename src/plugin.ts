import type {
  PluginToUi,
  SelectionInfo,
  UiToPlugin,
} from "./messages";

const PLUGIN_WIDTH = 440;
const PLUGIN_HEIGHT = 640;

penpot.ui.open("Penpot Vectorize", `?theme=${penpot.theme}`, {
  width: PLUGIN_WIDTH,
  height: PLUGIN_HEIGHT,
});

const send = (msg: PluginToUi): void => penpot.ui.sendMessage(msg);

function shapeHasImage(shape: ReturnType<typeof getFirstSelected>): {
  hasImageFill: boolean;
  isImageShape: boolean;
} {
  if (!shape) return { hasImageFill: false, isImageShape: false };
  const isImageShape = shape.type === "image";
  let hasImageFill = false;
  const fills = shape.fills;
  if (Array.isArray(fills)) {
    hasImageFill = fills.some(
      (f) => f && typeof f === "object" && "fillImage" in f && !!f.fillImage,
    );
  }
  return { hasImageFill, isImageShape };
}

function getFirstSelected() {
  const sel = penpot.selection;
  if (sel.length !== 1) return null;
  return sel[0];
}

function emitSelection(): void {
  const shape = getFirstSelected();
  if (!shape) {
    send({ source: "penpot", type: "selection", payload: null });
    return;
  }
  const { hasImageFill, isImageShape } = shapeHasImage(shape);
  const payload: SelectionInfo = {
    shapeId: shape.id,
    name: shape.name,
    width: shape.width,
    height: shape.height,
    hasImageFill,
    isImageShape,
  };
  send({ source: "penpot", type: "selection", payload });
  if (hasImageFill || isImageShape) void emitThumb(shape);
}

async function emitThumb(shape: NonNullable<ReturnType<typeof getFirstSelected>>): Promise<void> {
  try {
    const maxSide = Math.max(shape.width, shape.height);
    const scale = Math.min(48 / maxSide, 1);
    const bytes = await shape.export({ type: "png", scale });
    if (penpot.selection[0]?.id !== shape.id) return;
    send({ source: "penpot", type: "thumb", shapeId: shape.id, bytes });
  } catch {
    // Thumb is best-effort; silently ignore failures.
  }
}

async function handleExport(msg: Extract<UiToPlugin, { type: "request-export" }>): Promise<void> {
  const page = penpot.currentPage;
  const shape = page ? page.getShapeById(msg.shapeId) : null;
  if (!shape) {
    send({
      source: "penpot",
      type: "export-error",
      requestId: msg.requestId,
      message: "Shape no longer exists",
    });
    return;
  }
  try {
    const bytes = await shape.export({ type: "png", scale: msg.scale });
    send({
      source: "penpot",
      type: "image-data",
      requestId: msg.requestId,
      bytes,
      mimeType: "image/png",
      shapeId: shape.id,
      originX: shape.x,
      originY: shape.y,
      width: shape.width,
      height: shape.height,
      rotation: shape.rotation ?? 0,
      flipX: shape.flipX ?? false,
      flipY: shape.flipY ?? false,
    });
  } catch (err) {
    send({
      source: "penpot",
      type: "export-error",
      requestId: msg.requestId,
      message: err instanceof Error ? err.message : "Export failed",
    });
  }
}

function handleInsert(msg: Extract<UiToPlugin, { type: "insert-svg" }>): void {
  const group = penpot.createShapeFromSvg(msg.svg);
  if (!group) {
    send({
      source: "penpot",
      type: "insert-error",
      requestId: msg.requestId,
      message: "Penpot couldn't parse the generated SVG",
    });
    return;
  }

  const targetW = msg.width;
  const targetH = msg.height;
  if (group.width !== targetW || group.height !== targetH) {
    group.resize(targetW, targetH);
  }

  let targetX = msg.originX;
  const targetY = msg.originY;
  if (msg.mode === "next-to") {
    targetX = msg.originX + msg.width + 24;
  }
  group.x = targetX;
  group.y = targetY;

  if (msg.rotation && msg.rotation !== 0) {
    group.rotation = msg.rotation;
  }

  group.name = `Vectorized · ${group.name}`;

  if (msg.mode === "replace") {
    const page = penpot.currentPage;
    const original = page ? page.getShapeById(msg.originalShapeId) : null;
    if (original) original.remove();
  }

  penpot.selection = [group];
  send({ source: "penpot", type: "insert-done", requestId: msg.requestId });
}

penpot.ui.onMessage<UiToPlugin>((message) => {
  if (!message || typeof message !== "object") return;
  switch (message.type) {
    case "request-export":
      void handleExport(message);
      return;
    case "insert-svg":
      handleInsert(message);
      return;
    case "resize":
      penpot.ui.resize(message.w, message.h);
      return;
  }
});

penpot.on("selectionchange", emitSelection);

penpot.on("themechange", (theme) => {
  send({ source: "penpot", type: "theme", theme: theme as "light" | "dark" });
});

emitSelection();
