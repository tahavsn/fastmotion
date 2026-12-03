/**
 * HOOK (3s): the problem, felt. Emails pile in on every half beat until the screen is full,
 * then all of them get pulled into the product's mark. Chaos → order in one move.
 */
import { ScatterGather, Center, Animate, Solid, useSceneBeats, useFormat, useTheme } from "fastmotion";
import { Mark } from "../ui/Logo.js";
import { mails } from "../ui/Inbox.js";

function Card({ from, subject }: { from: string; subject: string }) {
  const t = useTheme();
  const { unit } = useFormat();
  const fs = unit * 0.026;
  return (
    <div style={{ display: "flex", gap: fs * 0.7, alignItems: "center", width: unit * 0.46, padding: fs * 0.8, borderRadius: fs * 1.1, background: "rgba(30,32,40,0.94)", boxShadow: "0 24px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.07) inset", fontFamily: t.fonts.text, color: "#fff" }}>
      <div style={{ flex: "none", width: fs * 2, height: fs * 2, borderRadius: "50%", background: "#2d3140", display: "grid", placeItems: "center", fontWeight: 700, fontSize: fs * 0.9 }}>{from[0]}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: fs }}>{from}</div>
        <div style={{ fontSize: fs * 0.9, opacity: 0.7, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{subject}</div>
      </div>
    </div>
  );
}

export function Hook() {
  const beat = useSceneBeats();
  const t = useTheme();
  return (
    <>
      <Solid color={t.colors.bg} />
      <ScatterGather each={beat(0.5)} delay={beat(0)} gatherAt={beat(4.2)} gatherDuration={beat(0.8)}>
        {mails.map((m) => (
          <Card key={m.from} from={m.from} subject={m.subject} />
        ))}
      </ScatterGather>
      <Center>
        <Animate in="pop" delay={beat(5)} spring={{ stiffness: 320, damping: 15 }}>
          <Mark size={0.14} />
        </Animate>
      </Center>
    </>
  );
}
