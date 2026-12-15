/**
 * The product UI, rebuilt as components so every row, tag and count can animate on its own.
 *
 * Rebuild only what the story shows, at video scale: bigger type, fewer rows, real copy.
 * Lay it out in its own px units (desktop 1440 wide, mobile 393 wide) and let <Browser>
 * or <Phone> scale it to the frame.
 */
import { Anchor, Stagger, useEnter, presetStyle, useTheme, type Time } from "fastmotion";
import { brand } from "../theme.js";

export interface Mail {
  from: string;
  subject: string;
  tag: string;
  tagColor: string;
}

export const mails: Mail[] = [
  { from: "Priya (Acme)", subject: "Contract redlines, need sign-off today", tag: "Needs reply", tagColor: "#ff7a45" },
  { from: "Stripe", subject: "Your payout of $4,210 is on its way", tag: "Receipts", tagColor: "#1fb57a" },
  { from: "Dan Okafor", subject: "Can we move Thursday's demo to 3pm?", tag: "Needs reply", tagColor: "#ff7a45" },
  { from: "Figma", subject: "Mara commented on Onboarding v4", tag: "FYI", tagColor: "#8b8f98" },
  { from: "Linear", subject: "3 issues assigned to you this week", tag: "FYI", tagColor: "#8b8f98" },
  { from: "Airline", subject: "Boarding pass: LIS → BER, Fri 08:40", tag: "Travel", tagColor: brand.primary },
];

/** A tag that pops in at `at` (relative to the scene). Before that, the row is "unsorted". */
function Tag({ label, color, at, size }: { label: string; color: string; at: Time; size: number }) {
  const p = useEnter({ delay: at, spring: { stiffness: 300, damping: 16 } });
  return (
    <span style={{ ...presetStyle("pop", p), display: "inline-block", padding: `${size * 0.22}px ${size * 0.6}px`, borderRadius: size, background: `${color}1f`, color, fontWeight: 600, fontSize: size * 0.85, whiteSpace: "nowrap" }}>
      {label}
    </span>
  );
}

function Row({ mail, tagAt, size, id }: { mail: Mail; tagAt?: Time; size: number; id?: string }) {
  const t = useTheme();
  const row = (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.8, padding: `${size * 0.7}px ${size}px`, borderBottom: "1px solid rgba(0,0,0,0.06)", fontFamily: t.fonts.text, background: "#fff" }}>
      <div style={{ width: size * 1.9, height: size * 1.9, borderRadius: "50%", background: "#eef0f4", display: "grid", placeItems: "center", fontWeight: 700, fontSize: size * 0.8, color: "#4a4f5a", flex: "none" }}>{mail.from[0]}</div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: size, color: "#101114" }}>{mail.from}</div>
        <div style={{ fontSize: size * 0.85, color: "#5d626d", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{mail.subject}</div>
      </div>
      {tagAt !== undefined && <Tag label={mail.tag} color={mail.tagColor} at={tagAt} size={size} />}
    </div>
  );
  return id ? <Anchor id={id} protect>{row}</Anchor> : row;
}

/**
 * Inbox list. `tagsFrom` is when sorting starts; one tag lands every `tagEvery` frames.
 * `size` is the body font size in the device's own px.
 */
export function InboxList({ size = 26, tagsFrom, tagEvery = 6, count = mails.length }: { size?: number; tagsFrom?: number; tagEvery?: number; count?: number }) {
  return (
    <Anchor id="inbox-list" style={{ background: "#fff" }}>
      <Stagger each="0.05s" in="up" distance={size}>
        {mails.slice(0, count).map((m, i) => (
          <Row key={m.from} mail={m} size={size} tagAt={tagsFrom === undefined ? undefined : tagsFrom + i * tagEvery} id={i === 0 ? "first-row" : undefined} />
        ))}
      </Stagger>
    </Anchor>
  );
}

/** Desktop app: sidebar with counts + inbox list. Lays out at 1440×900. */
export function InboxApp({ tagsFrom, tagEvery }: { tagsFrom?: number; tagEvery?: number }) {
  const t = useTheme();
  const folders: Array<[string, string, string]> = [
    ["Needs reply", "2", "#ff7a45"],
    ["Receipts", "1", "#1fb57a"],
    ["Travel", "1", brand.primary],
    ["FYI", "2", "#8b8f98"],
  ];
  return (
    <div style={{ display: "flex", height: "100%", fontFamily: t.fonts.text }}>
      <div style={{ width: 300, padding: "34px 22px", background: "#f4f5f7", borderRight: "1px solid rgba(0,0,0,0.06)" }}>
        <div style={{ fontWeight: 700, fontSize: 30, letterSpacing: "-0.03em", marginBottom: 28, color: "#101114" }}>{brand.name}</div>
        {folders.map(([name, n, color]) => (
          <Anchor key={name} id={`folder-${name}`}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, fontSize: 22, color: "#2c3038" }}>
              <span style={{ width: 12, height: 12, borderRadius: 4, background: color }} />
              <span style={{ flex: 1 }}>{name}</span>
              <span style={{ fontWeight: 600, color: "#8b8f98" }}>{n}</span>
            </div>
          </Anchor>
        ))}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ padding: "30px 32px 18px", fontSize: 36, fontWeight: 700, letterSpacing: "-0.03em", color: "#101114" }}>Inbox</div>
        <InboxList size={26} tagsFrom={tagsFrom} tagEvery={tagEvery} />
      </div>
    </div>
  );
}
