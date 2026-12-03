// Shape of the handle that @fastmotion/core/runtime exposes inside the page.
export {};
declare global {
  interface Window {
    __fastmotion?: {
      meta: import("./render.js").CompositionMeta;
      formats: Record<string, { width: number; height: number }>;
      seek(frame: number): Promise<void>;
      cues(): import("@fastmotion/core").Cue[];
      sequences(): import("@fastmotion/core").SequenceInfo[];
    };
    __fastmotionError?: string;
  }
}
