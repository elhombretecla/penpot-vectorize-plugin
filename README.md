# Penpot Vectorize

A Penpot plugin that turns the selected bitmap image (a PNG/JPG inside an
Image shape, or any shape with an image fill) into editable SVG paths and
inserts them back into the canvas.

<img width="1497" height="888" alt="cover-vectorize" src="https://github.com/user-attachments/assets/27a0b237-afcc-4c36-a7e4-4a14bce6fc2a" />


## Requirements

- Node.js (LTS) and npm
- A running Penpot workspace (cloud or self-hosted) where you can install
  custom plugins via the Plugin Manager (`Ctrl + Alt + P`).

## Install and run

```bash
npm install
npm run dev
```

This starts a local server at `http://localhost:4400`. To load the plugin in
Penpot:

1. Open any Penpot file.
2. Press `Ctrl + Alt + P` to open the Plugin Manager.
3. Paste `http://localhost:4400/manifest.json` and install.
4. Run **Penpot Vectorize** from the plugins list.

For a production build:

```bash
npm run build
```

The output goes to `dist/` and can be served from any static host. Point
Penpot at `<host>/manifest.json` to install.

## How to use it

1. Select a single bitmap on the canvas. This can be a native Image shape or
   any shape (Rectangle, Ellipse, etc.) whose first fill is an image fill.
2. Open the plugin. The Source card shows a live thumbnail of the selection
   plus its pixel dimensions.
3. Pick a **Style preset**:
   - **Logo:** black & white, crisp edges, few paths.
   - **Photo:** up to 24 colors with smoothing — for photographic input.
   - **Illustration:** balanced curves and color count.
   - **Sketch:** grayscale with stroked outlines.
   - **Poster:** bold, posterized palette.
   - **Custom:** unlocks the Fine-tuning sliders.
4. (Custom preset only) Tweak the **Fine-tuning** sliders: palette size,
   path detail, smoothing, and minimum path length. Toggle **Stroke mode**
   to render outlines instead of filled regions.
5. Click **Vectorize**. The Preview pane shows the result with tabs to
   compare **Original / Vector / Split**, plus stats (paths, colors, KB).
6. Click **Insert** to place the SVG into the canvas. Use the split-button
   menu to choose the placement mode:
   - **Place next to** (default): leaves the original bitmap alone and puts
     the SVG to its right.
   - **Replace original:** removes the bitmap and places the SVG in the
     same spot.
   - **On top of original:** keeps the bitmap and stacks the SVG over it.

The inserted result is a Penpot `Group` of paths, so it can be ungrouped
and edited individually like any other vector content.

<!-- Add a UI screenshot here once available -->

## Architecture

```
src/
├─ plugin.ts          # Runs in the Penpot context. Tracks selection,
│                     # exports the bitmap as PNG bytes, and inserts the
│                     # resulting SVG back into the canvas.
├─ main.ts            # Iframe entry. Owns the store, mounts panels,
│                     # routes plugin <-> UI messages.
├─ messages.ts        # Shared message and selection types between
│                     # plugin and UI.
├─ presets.ts         # Preset list + ImageTracer options + slider
│                     # mapping for the Custom preset.
├─ png-decode.ts      # PNG Uint8Array -> ImageData via Blob, Image,
│                     # and a 2D canvas. Also computes export scale
│                     # (auto-downscale for large bitmaps).
├─ vectorizer.ts      # Wraps ImageTracer.imagedataToSVG, runs an
│                     # async yield, and sanitizes the result with
│                     # DOMParser (tag whitelist, drops on* attrs).
├─ ui/
│  ├─ state.ts        # Tiny reactive store (subscribe + patch).
│  ├─ source-panel.ts # Selection thumbnail and empty state.
│  ├─ preset-chips.ts # Six preset cards.
│  ├─ advanced-panel.ts # Sliders + stroke toggle (Custom only).
│  ├─ preview-panel.ts  # Original / Vector / Split tabs + stats.
│  └─ action-bar.ts   # Vectorize + Insert split-button.
└─ style.css          # Plugin-specific styles built on top of
                      # @penpot/plugin-styles.

public/
└─ manifest.json      # Penpot plugin manifest.
```

### Why the tracing lives in the UI

The Penpot plugin context exposes `shape.export({ type: "png" })`, but it is
a sandboxed JS environment without `Image`, `<canvas>`, or `DOMParser`.
Tracing a bitmap requires `ImageData`, and `ImageData` requires a canvas, so
the work has to happen inside the plugin's iframe, which is a normal browser
context. The plugin process only orchestrates Penpot reads and writes:

```
plugin.ts  --(PNG bytes via penpot.ui.sendMessage)-->  main.ts
plugin.ts  <-(SVG string via parent.postMessage)----   main.ts
```

### Tracer

[`imagetracerjs`](https://github.com/jankovicsandras/imagetracerjs) was
chosen for two reasons:

1. It is a vanilla-JS browser library, no workers, no WASM, and bundles
   cleanly inside the plugin iframe (~12 KB gzipped).
2. It exposes all the knobs the UI exposes — palette size (`numberofcolors`
   or `pal`), line/curve error thresholds (`ltres`, `qtres`), path culling
   (`pathomit`), blur preprocessing (`blurradius`), and stroke vs fill
   rendering — so the preset layer can map directly to options.

The output is a self-contained SVG string with only paths and an optional
viewBox, no embedded `<image>` tags, so `penpot.createShapeFromSvg` (the
synchronous variant) is enough — no need for `createShapeFromSvgWithImages`.

## Design choices

- **Export, not fill introspection.** The plugin reads the bitmap by calling
  `shape.export({ type: "png", scale })`. This works uniformly for native
  Image shapes and for any shape with an image fill, and it respects the
  shape's clip and crop — what you see in Penpot is what gets traced.
  Reading `fillImage.id` directly would have required a backend fetch and
  would have skipped the shape's transformations.
- **Auto-downscale.** Bitmaps larger than 2048 px on the long side are
  exported at a lower scale (1024 px target for >8 MP, 2048 px otherwise).
  ImageTracer is roughly O(pixels²) on memory and time, so this keeps the
  plugin responsive even on photos straight from a camera.
- **Group, not loose paths.** The result is inserted as a `Group` so it
  matches the bounding box and position of the original and so the user can
  decide whether to `Ungroup` for path-level editing.
- **Placement modes.** *Place next to* is the default because it is
  non-destructive — the original bitmap stays in place for comparison. The
  *Replace* and *On top* modes are one menu click away for users who know
  exactly what they want.
- **Per-render cache key for the preview.** The Vector pane is cached on
  `${pathCount}:${byteSize}:${colorCount}` and the Original pane on its
  data URL. When either changes (new preset, new selection), the cache key
  changes and the pane re-renders. When the result is invalidated, both
  cache keys are deleted so the next valid result always re-mounts.
- **`requestId` correlation.** Every export+trace+insert cycle has a UUID.
  If the selection changes mid-trace, results with a stale `requestId` are
  dropped — no flashing of obsolete vectors.
- **SVG sanitization.** Even though `imagetracerjs` is trusted, the result
  is parsed with `DOMParser`, restricted to a whitelist of vector tags
  (`svg`, `g`, `path`, `polygon`, `polyline`, `rect`, `circle`, `ellipse`,
  `line`, `defs`, `title`, `desc`), and any `on*` attribute is stripped
  before it is handed to `createShapeFromSvg`. Defense in depth.

## Known limitations

- **Single-shape selection.** The plugin only acts on one shape at a time.
  If zero or more than one shape is selected, the action bar disables the
  Vectorize button and the Source panel shows an empty state. Tracing
  multiple bitmaps in a single run is not supported yet.
- **Tracing time grows with pixel count.** Even with auto-downscale, dense
  photographic input with a large palette (24+ colors) can take several
  seconds inside the iframe. The button shows the current phase
  (`Exporting…`, `Decoding…`, `Tracing…`) but the work is on the main
  thread of the iframe, not a worker — see *Worker?* below.
- **Stroke mode is for line-art.** Toggling Stroke mode in the Custom
  preset switches to ImageTracer's stroked rendering, which only looks
  good on inputs that already look like line art (sketches, scans of
  drawings). On photos it produces noisy outlines around every region.
- **Rotation and flip are reapplied, not baked.** The exported PNG already
  reflects the shape's current rotation/flip, so the inserted Group is
  positioned with `x/y` at the original `bounds.x/y` and gets
  `rotation = shape.rotation` reapplied. Complex transforms (skewed parents,
  nested boards with transforms) may end up slightly offset; reposition
  manually in those cases.
- **No animation / no per-layer color edits.** The output is a single
  group of static paths. Editing individual colors in the result is done
  via `Ungroup` and Penpot's normal fill editor — the plugin does not
  expose a per-region color picker.

### Why no worker?

`imagetracerjs` reaches into `document.createElement` internally, so it can
not be moved into a Web Worker without forking the library. Yielding via
`setTimeout(0)` before the trace call is enough to let the UI repaint and
show the *Tracing…* state, which covers the common case. Moving to a worker
(or a different tracer) is the obvious next step if tracing becomes the
dominant cost.

## Penpot API observations

- `shape.export({ type: "png" })` is the canonical way to rasterize a shape
  from the plugin side. It returns a `Uint8Array` of PNG bytes (no
  `getImageData` is exposed). The same call works for Image shapes and for
  any shape with an image fill, which is what makes "bitmap inside a
  rectangle" a first-class case.
- `penpot.createShapeFromSvg(svgString)` is synchronous and accepts a
  trimmed-down SVG (just paths, viewBox, no `<image>` references). The
  async `createShapeFromSvgWithImages` is only needed when the SVG embeds
  raster assets, which `imagetracerjs` never produces.
- The shape returned by `createShapeFromSvg` is a `Group` whose internal
  `width`/`height` come from its bounding box. `group.resize(w, h)` is what
  to call to match the original bitmap's dimensions — `width`/`height` are
  read-only.
- `penpot.ui.sendMessage` round-trips `Uint8Array` payloads correctly via
  `structuredClone`, so PNG bytes can be passed straight to the UI without
  base64 encoding.
- The plugin needs `content:read` and `content:write`. Read for the
  selection and for `shape.export`; write for `createShapeFromSvg` and for
  removing the original in Replace mode.

## Scripts

- `npm run dev` — watch build + serve at `http://localhost:4400`.
- `npm run build` — type-check and produce a static bundle in `dist/`.

## License

This project is licensed under the MIT License - see the LICENSE file for details.
