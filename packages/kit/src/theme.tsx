import { createContext, useContext, type ReactNode } from "react";

/**
 * Brand tokens. Every kit component reads these, so one <Theme> restyles the whole video.
 * Use them in your own components too: `const t = useTheme()`.
 */
export interface ThemeTokens {
  fonts: { display: string; text: string; mono: string };
  colors: {
    /** Scene background. */
    bg: string;
    /** Main text on bg. */
    fg: string;
    /** Secondary text on bg. */
    muted: string;
    /** Cards, bubbles, devices. */
    surface: string;
    /** Text on surface. */
    surfaceFg: string;
    surfaceMuted: string;
    /** Hairlines on surface. */
    border: string;
    /** Brand accent first; more colors are used for rotation (one accent per scene). */
    accents: string[];
    success: string;
  };
  /** Corner radius in px at a 1080 unit; components scale it with the format. */
  radius: number;
  /** Text tracking for display type, in em. */
  displayTracking: number;
}

const system = `system-ui, -apple-system, "Segoe UI", sans-serif`;

export const defaultTheme: ThemeTokens = {
  fonts: { display: system, text: system, mono: `ui-monospace, "SF Mono", Menlo, monospace` },
  colors: {
    bg: "#0b0b0f",
    fg: "#ffffff",
    muted: "rgba(255,255,255,0.62)",
    surface: "#ffffff",
    surfaceFg: "#0f1115",
    surfaceMuted: "#6b7280",
    border: "rgba(15,17,21,0.08)",
    accents: ["#3b5bff", "#ff6a2b", "#e0245e", "#18b46b"],
    success: "#18b46b",
  },
  radius: 28,
  displayTracking: -0.035,
};

/** Light preset, in the style of the Notion, LangEase and Google Vids references. */
export const lightTheme: ThemeTokens = {
  ...defaultTheme,
  colors: {
    ...defaultTheme.colors,
    bg: "#f6f6f4",
    fg: "#111111",
    muted: "rgba(17,17,17,0.55)",
  },
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K] };

/** Make a theme by overriding parts of a base (default: dark `defaultTheme`; `lightTheme` for light scenes). */
export function createTheme(overrides: DeepPartial<ThemeTokens>, base: ThemeTokens = defaultTheme): ThemeTokens {
  return {
    ...base,
    ...overrides,
    fonts: { ...base.fonts, ...overrides.fonts },
    colors: { ...base.colors, ...overrides.colors } as ThemeTokens["colors"],
  };
}

const ThemeContext = createContext<ThemeTokens>(defaultTheme);

/** Provide brand tokens (fonts, colors, accents, radius) to everything inside. Nest a different Theme per scene for light/dark scenes. */
export function Theme({ theme, children }: { theme: ThemeTokens; children: ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/** Read the current brand tokens in your own components. */
export const useTheme = () => useContext(ThemeContext);

/** Accent for scene index i (cycles), for the one-accent-per-scene rhythm. */
export function useAccent(i = 0): string {
  const { accents } = useTheme().colors;
  return accents[((i % accents.length) + accents.length) % accents.length]!;
}
