/**
 * Runs inside a thumbnail page (serialized by Playwright, so it must not reference anything
 * outside its own body). Lists every visible text block with its box, size and color. Text
 * inside <At> (a frozen moment of the video) is part of the picture and is skipped.
 */
export interface ThumbText {
  text: string;
  /** Effective font size in stage px. */
  px: number;
  /** Box in stage px: [x0, y0, x1, y1]. */
  box: [number, number, number, number];
  /** Text color as [r, g, b], or null when it isn't a solid fill (gradient or image text). */
  color: [number, number, number] | null;
}

export interface ThumbCheckResult {
  width: number;
  height: number;
  /** Visible words (a word built letter by letter counts once). */
  words: number;
  text: ThumbText[];
}

export function thumbnailCheck(): ThumbCheckResult {
  const stage = document.getElementById("fm-stage");
  if (!stage) return { width: 0, height: 0, words: 0, text: [] };
  const S = stage.getBoundingClientRect();
  const W = stage.offsetWidth;
  const H = stage.offsetHeight;

  const opacityOf = (el: Element | null): number => {
    let o = 1;
    for (let e = el; e && e !== stage.parentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "none") return 0;
      o *= Number(cs.opacity);
    }
    return o;
  };
  // One entry per block (a headline, a chip), not per word span: climb out of inline elements
  // and out of word spans laid out in a flex/grid row.
  const blockOf = (el: Element): Element => {
    let e = el;
    while (e.parentElement && e !== stage) {
      const d = getComputedStyle(e).display;
      const inline = d === "inline" || d === "inline-block";
      const p = e.parentElement;
      const wordInRow = e.children.length === 0 && e.tagName === "SPAN" && /flex|grid/.test(getComputedStyle(p).display) && Array.from(p.children).every((c) => c.children.length === 0);
      if (!inline && !wordInRow) break;
      e = p;
    }
    return e;
  };
  const rgb = (c: string): [number, number, number] | null => {
    const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(c);
    if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };

  const out: ThumbText[] = [];
  let words = 0;
  // Letter-by-letter builds put each character in its own span, grouped per word: count a
  // group of single-character nodes under one parent as one word.
  let charGroup: Element | null = null;
  const seen = new Set<Element>();
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue;
    if (opacityOf(node.parentElement) < 0.6) continue;
    if (node.parentElement.closest("[data-fm-at]")) continue; // the video's own UI: picture, not copy
    const raw = node.textContent;
    const parts = raw.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
    const single = raw.trim().length === 1 ? node.parentElement.parentElement : null;
    if (!(single && single === charGroup)) words += parts.length;
    charGroup = single;
    const el = blockOf(node.parentElement);
    if (seen.has(el)) continue;
    seen.add(el);
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    if (!text || r.width < 1 || r.height < 1) continue;
    const box: [number, number, number, number] = [r.left - S.left, r.top - S.top, r.right - S.left, r.bottom - S.top];
    if (box[2] <= 0 || box[3] <= 0 || box[0] >= W || box[1] >= H) continue;
    const html = el as HTMLElement;
    const scale = html.offsetWidth ? el.getBoundingClientRect().width / html.offsetWidth : 1;
    const cs = getComputedStyle(node.parentElement);
    const fill = cs.getPropertyValue("-webkit-text-fill-color") || cs.color;
    const clipped = cs.getPropertyValue("-webkit-background-clip") === "text" || cs.backgroundClip === "text";
    out.push({
      text: text.length > 40 ? text.slice(0, 39) + "…" : text,
      px: Math.round(parseFloat(cs.fontSize) * scale),
      box,
      color: clipped ? null : rgb(fill),
    });
  }
  return { width: W, height: H, words, text: out };
}
