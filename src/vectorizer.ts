import ImageTracer from "imagetracerjs";
import type { TracerOptions } from "imagetracerjs";

export interface VectorizeResult {
  svg: string;
  pathCount: number;
  byteSize: number;
  colorCount: number;
}

export async function vectorize(
  imageData: ImageData,
  options: TracerOptions,
): Promise<VectorizeResult> {
  await new Promise<void>((r) => setTimeout(r, 0));
  const rawSvg = ImageTracer.imagedataToSVG(imageData, options);
  const sanitized = sanitizeSvg(rawSvg);
  return {
    svg: sanitized,
    pathCount: countPaths(sanitized),
    byteSize: new Blob([sanitized]).size,
    colorCount: countColors(sanitized),
  };
}

const ALLOWED_TAGS = new Set([
  "svg",
  "g",
  "path",
  "polygon",
  "polyline",
  "rect",
  "circle",
  "ellipse",
  "line",
  "defs",
  "title",
  "desc",
]);

export function sanitizeSvg(svg: string): string {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const parserError = doc.querySelector("parsererror");
  if (parserError) return "";
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== "svg") return "";
  pruneNode(root);
  return new XMLSerializer().serializeToString(root);
}

function pruneNode(node: Element): void {
  for (const attr of Array.from(node.attributes)) {
    if (attr.name.startsWith("on")) node.removeAttribute(attr.name);
  }
  for (const child of Array.from(node.children)) {
    if (!ALLOWED_TAGS.has(child.tagName.toLowerCase())) {
      child.remove();
      continue;
    }
    pruneNode(child);
  }
}

function countPaths(svg: string): number {
  const matches = svg.match(/<(path|polygon|polyline)\b/g);
  return matches ? matches.length : 0;
}

function countColors(svg: string): number {
  const colors = new Set<string>();
  const regex = /fill="([^"]+)"|stroke="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(svg)) !== null) {
    const c = match[1] ?? match[2];
    if (c && c !== "none") colors.add(c);
  }
  return colors.size;
}
