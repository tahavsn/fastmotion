import { type ReactNode, type CSSProperties } from "react";

/** Match one axis-aligned box per id in neighboring Series scenes with kind="shared". Set dimensions on style and animate inside the wrapper. */
export function SharedElement({ id, style, children }: { id: string; style?: CSSProperties; children: ReactNode }) {
  return <div data-fm-shared={id} style={{ ...style, transformOrigin: "0 0" }}>{children}</div>;
}

/** Map both live scene elements to the same viewport rectangle. No previous frame is required. */
export function matchBoxes(from: HTMLElement, to: HTMLElement, progress: number) {
  const boxes = (scene: HTMLElement) => Array.from(scene.querySelectorAll<HTMLElement>("[data-fm-shared]"))
    .filter(el => el.closest("[data-fm-scene]") === scene);
  const targets = new Map(boxes(to).map(el => [el.dataset.fmShared, el]));
  const restore: (() => void)[] = [];
  for (const a of boxes(from)) {
    const b = targets.get(a.dataset.fmShared);
    if (!b) continue;
    const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
    if (!r.width || !r.height || !s.width || !s.height) continue;
    const mix = (x: number, y: number) => x + (y - x) * progress;
    const x = mix(r.left, s.left), y = mix(r.top, s.top);
    const w = mix(r.width, s.width), h = mix(r.height, s.height);
    function map(el: HTMLElement, rect: DOMRect) {
      const old = el.style.transform;
      const dx = (x - rect.left) * el.offsetWidth / rect.width;
      const dy = (y - rect.top) * el.offsetHeight / rect.height;
      el.style.transform = `translate(${dx}px,${dy}px) scale(${w / rect.width},${h / rect.height})`;
      restore.push(() => { el.style.transform = old; });
    }
    map(a, r);
    map(b, s);
  }
  return () => restore.forEach(fn => fn());
}
