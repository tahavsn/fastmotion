import { createContext } from "react";
import type { AudioSettings } from "./audio.js";

/** The composition's audio settings, provided by the runtime. */
export const AudioContext = createContext<AudioSettings | null>(null);
