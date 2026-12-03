/** The product's command box: a text field and a primary button, sized for video. */
import { Anchor, Typewriter, usePress, useFormat, useTheme, type Time } from "fastmotion";
import { brand } from "../theme.js";

export function PromptBox({ text, typeAt, pressAt }: { text: string; typeAt: Time; pressAt: Time }) {
  const t = useTheme();
  const { unit, pick } = useFormat();
  const press = usePress(pressAt);
  const fs = unit * pick({ landscape: 0.034, vertical: 0.042 });
  return (
    <Anchor id="prompt">
      <div style={{ width: unit * pick({ landscape: 0.95, vertical: 0.86 }), padding: fs * 0.9, borderRadius: fs * 0.9, background: "#fff", boxShadow: "0 30px 80px rgba(20,30,60,0.14), 0 0 0 1px rgba(0,0,0,0.05)", display: "flex", flexDirection: "column", gap: fs * 0.8 }}>
        <Typewriter text={text} delay={typeAt} cps={24} size={pick({ landscape: 0.034, vertical: 0.042 })} weight={500} color="#101114" align="left" maxWidth="100%" />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Anchor id="sort-button">
            <div style={{ padding: `${fs * 0.45}px ${fs * 1.1}px`, borderRadius: fs * 2, background: brand.primary, color: "#fff", fontFamily: t.fonts.text, fontWeight: 600, fontSize: fs * 0.85, transform: `scale(${1 - 0.07 * press})`, boxShadow: `0 ${fs * 0.3}px ${fs}px ${brand.primary}55` }}>Sort it</div>
          </Anchor>
        </div>
      </div>
    </Anchor>
  );
}
