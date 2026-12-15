/**
 * Runs inside the page at one frame (serialized by Playwright, so it must not reference
 * anything outside its own body). Reports visible text that is too small or too close to
 * the frame edge, and any real-time CSS animation or transition.
 */
export interface PageCheckArgs {
  textWarn: number;
  textError: number;
  edgeMargin: number;
}

export interface TextFinding {
  kind: "small" | "edge" | "subject";
  text: string;
  /** Effective on-screen font size in stage px. */
  px: number;
  severity: "error" | "warning";
}

export interface PageCheckResult {
  text: TextFinding[];
  animations: string[];
}

export function pageCheck(args: PageCheckArgs): PageCheckResult {
  const stage = document.getElementById("fm-stage");
  const out: PageCheckResult = { text: [], animations: [] };
  if (!stage) return out;

  for (const a of document.getAnimations()) {
    const anim = a as Animation & { animationName?: string; transitionProperty?: string };
    out.animations.push(anim.animationName ? `animation "${anim.animationName}"` : anim.transitionProperty ? `transition on ${anim.transitionProperty}` : "Web Animation");
  }

  const S = stage.getBoundingClientRect();
  const k = stage.offsetWidth ? S.width / stage.offsetWidth : 1; // page zoom (studio scale), normally 1
  const W = stage.offsetWidth;
  const H = stage.offsetHeight;
  const unit = Math.min(W, H);

  const opacityOf = (el: Element | null): number => {
    let o = 1;
    for (let e = el; e && e !== stage.parentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "none") return 0;
      o *= Number(cs.opacity);
    }
    return o;
  };

  // Report text per block (a headline, a chip, a row), not per inline span: typewriters and
  // word builds split text into one span per character or word.
  // Flex items are "blockified" (an inline-block word in a flex headline computes as block),
  // so also climb out of leaf spans whose parent holds only leaf text elements.
  const leafOnly = (p: Element) => Array.from(p.children).every((c) => c.children.length === 0 || c.tagName === "B" || c.tagName === "STRONG" || c.tagName === "EM");
  const blockOf = (el: Element): Element => {
    let e = el;
    while (e.parentElement && e !== stage) {
      const d = getComputedStyle(e).display;
      const inline = d === "inline" || d === "inline-block";
      const wordInRow = e.children.length === 0 && e.tagName === "SPAN" && leafOnly(e.parentElement) && /flex|grid/.test(getComputedStyle(e.parentElement).display);
      if (!inline && !wordInRow) break;
      e = e.parentElement;
    }
    return e;
  };

  // Check opted-in subjects even when zoomed or entirely outside the viewport.
  for (const el of stage.querySelectorAll<HTMLElement>("[data-fm-protect]")) {
    if (opacityOf(el) < .6) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.left < S.left - k || r.top < S.top - k || r.right > S.right + k || r.bottom > S.bottom + k)
      out.text.push({ kind: "subject", text: el.dataset.fmAnchor!, px: 0, severity: "error" });
  }

  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue;
    const el = blockOf(node.parentElement);
    if (seen.has(el)) continue;
    seen.add(el);
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    if (!text || r.width < 1 || r.height < 1) continue;
    // Range includes translated glyphs still hidden below a masked word.
    const mask = el.tagName === "SPAN" && getComputedStyle(el).overflow === "hidden"
      ? el.getBoundingClientRect() : r;
    const x0 = (Math.max(r.left, mask.left) - S.left) / k;
    const y0 = (Math.max(r.top, mask.top) - S.top) / k;
    const x1 = (Math.min(r.right, mask.right) - S.left) / k;
    const y1 = (Math.min(r.bottom, mask.bottom) - S.top) / k;
    if (x1 <= x0 || y1 <= y0) continue;
    if (x1 <= 0 || y1 <= 0 || x0 >= W || y0 >= H) continue; // fully off screen: not visible
    if (opacityOf(node.parentElement) < 0.6) continue; // fading in or out

    // Effective size includes every ancestor transform (camera zoom, device scale).
    const html = el as HTMLElement;
    const scale = html.offsetWidth ? el.getBoundingClientRect().width / k / html.offsetWidth : 1;
    const px = parseFloat(getComputedStyle(node.parentElement).fontSize) * scale;
    const snippet = text.length > 40 ? text.slice(0, 39) + "…" : text;
    if (px < args.textError * unit) out.text.push({ kind: "small", text: snippet, px: Math.round(px), severity: "error" });
    else if (px < args.textWarn * unit) out.text.push({ kind: "small", text: snippet, px: Math.round(px), severity: "warning" });

    // Text the camera has zoomed past the frame edge is a deliberate crop, not a layout bug.
    if (scale > 1.05) continue;
    const mx = args.edgeMargin * W;
    const my = args.edgeMargin * H;
    if (x0 < mx || y0 < my || x1 > W - mx || y1 > H - my) {
      const cut = x0 < -1 || y0 < -1 || x1 > W + 1 || y1 > H + 1;
      out.text.push({ kind: "edge", text: snippet, px: Math.round(px), severity: cut ? "error" : "warning" });
    }
  }
  return out;
}
