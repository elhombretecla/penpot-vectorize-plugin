export interface SelectionInfo {
  shapeId: string;
  name: string;
  width: number;
  height: number;
  hasImageFill: boolean;
  isImageShape: boolean;
}

export type Theme = "light" | "dark";

export type InsertMode = "next-to" | "replace" | "on-top";

export type PluginToUi =
  | { source: "penpot"; type: "theme"; theme: Theme }
  | { source: "penpot"; type: "selection"; payload: SelectionInfo | null }
  | { source: "penpot"; type: "thumb"; shapeId: string; bytes: Uint8Array }
  | {
      source: "penpot";
      type: "image-data";
      requestId: string;
      bytes: Uint8Array;
      mimeType: "image/png";
      shapeId: string;
      originX: number;
      originY: number;
      width: number;
      height: number;
      rotation: number;
      flipX: boolean;
      flipY: boolean;
    }
  | {
      source: "penpot";
      type: "export-error";
      requestId: string;
      message: string;
    }
  | { source: "penpot"; type: "insert-done"; requestId: string }
  | { source: "penpot"; type: "insert-error"; requestId: string; message: string };

export type UiToPlugin =
  | {
      type: "request-export";
      shapeId: string;
      scale: number;
      requestId: string;
    }
  | {
      type: "insert-svg";
      svg: string;
      mode: InsertMode;
      originalShapeId: string;
      originX: number;
      originY: number;
      width: number;
      height: number;
      rotation: number;
      requestId: string;
    }
  | { type: "resize"; w: number; h: number };
