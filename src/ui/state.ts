import type { InsertMode, SelectionInfo } from "../messages";
import { DEFAULT_FINE_TUNING, type FineTuning, type PresetId } from "../presets";
import type { VectorizeResult } from "../vectorizer";

export type Status =
  | { kind: "idle" }
  | { kind: "exporting"; requestId: string }
  | { kind: "decoding"; requestId: string }
  | { kind: "tracing"; requestId: string }
  | { kind: "inserting"; requestId: string }
  | { kind: "ready"; requestId: string }
  | { kind: "error"; message: string };

export type PreviewTab = "original" | "vector" | "split";

export interface AppState {
  theme: "light" | "dark";
  selection: SelectionInfo | null;
  thumbUrl: string | null;
  preset: PresetId;
  fine: FineTuning;
  advancedOpen: boolean;
  status: Status;
  result: VectorizeResult | null;
  originalPreview: string | null;
  previewTab: PreviewTab;
  insertMode: InsertMode;
  insertMenuOpen: boolean;
  downscaleNotice: { active: boolean; targetMax: number };
  sourceMeta: {
    originX: number;
    originY: number;
    width: number;
    height: number;
    rotation: number;
    flipX: boolean;
    flipY: boolean;
  } | null;
}

export type Listener = (state: AppState) => void;

export class Store {
  private state: AppState;
  private listeners = new Set<Listener>();

  constructor(initial: AppState) {
    this.state = initial;
  }

  get(): AppState {
    return this.state;
  }

  set(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  patch(updater: (s: AppState) => Partial<AppState>): void {
    this.state = { ...this.state, ...updater(this.state) };
    this.emit();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.state);
  }
}

export function createInitialState(theme: "light" | "dark"): AppState {
  return {
    theme,
    selection: null,
    thumbUrl: null,
    preset: "illustration",
    fine: { ...DEFAULT_FINE_TUNING },
    advancedOpen: false,
    status: { kind: "idle" },
    result: null,
    originalPreview: null,
    previewTab: "split",
    insertMode: "next-to",
    insertMenuOpen: false,
    downscaleNotice: { active: false, targetMax: 0 },
    sourceMeta: null,
  };
}
