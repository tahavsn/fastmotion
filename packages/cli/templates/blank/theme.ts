/** Brand tokens: take them from the real product (CSS variables, Tailwind config, site). */
import { createTheme } from "fastmotion";
import { fonts, loadFont } from "fastmotion/fonts";

export const display = loadFont(fonts.inter);
export const text = loadFont(fonts.inter);

export const theme = createTheme({
  fonts: { display, text },
  colors: { bg: "#0b0b0f", fg: "#ffffff", muted: "rgba(255,255,255,0.6)", accents: ["#3d6bff", "#ff7a45", "#1fb57a", "#f2c94c"] },
});
