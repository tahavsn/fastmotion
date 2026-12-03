/**
 * Brand tokens. Take these from the real product: its CSS variables, Tailwind config,
 * design tokens or website. Every scene reads them through useTheme().
 */
import { createTheme, lightTheme } from "fastmotion";
import { fonts, loadFont } from "fastmotion/fonts";

// Swap for the product's own fonts: loadFont(fonts.inter), or loadFont({ family, src }) for a .woff2.
export const display = loadFont(fonts.geist);
export const text = loadFont(fonts.geist);
export const mono = loadFont(fonts.geistMono);

export const brand = {
  name: "Relay",
  url: "relay.example.com",
  primary: "#3d6bff",
  ink: "#0b0d12",
  paper: "#f6f6f3",
};

/** Dark scenes (hook, reveal, numbers, end card). */
export const dark = createTheme({
  fonts: { display, text, mono },
  colors: {
    bg: brand.ink,
    fg: "#ffffff",
    muted: "rgba(255,255,255,0.62)",
    accents: [brand.primary, "#ff7a45", "#1fb57a", "#f2c94c"],
  },
});

/** Light scenes (product UI). */
export const light = createTheme(
  {
    fonts: { display, text, mono },
    colors: { bg: brand.paper, fg: "#101114", muted: "rgba(16,17,20,0.55)", accents: [brand.primary, "#ff7a45", "#1fb57a", "#f2c94c"] },
  },
  lightTheme,
);
