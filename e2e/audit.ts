import { appendFileSync } from 'node:fs';
import type { Page, TestInfo } from '@playwright/test';

export type Severity = 'error' | 'warn';
export interface Finding { project: string; page: string; rule: string; severity: Severity; detail: string }

/**
 * Automated checks taken from the ui-ux-pro-max quick reference:
 * accessibility (names, alt, headings, contrast), touch targets, layout (no horizontal scroll, nothing hidden
 * behind the fixed tab bar), typography (minimum size) and consistency (one h1, nav present, same header band).
 */
export async function audit(page: Page, info: TestInfo, label: string): Promise<Finding[]> {
  const mobile = (page.viewportSize()?.width ?? 1280) < 768;
  const raw = await page.evaluate(({ mobile }) => {
    const out: { rule: string; severity: 'error' | 'warn'; detail: string }[] = [];
    const add = (rule: string, severity: 'error' | 'warn', detail: string) => out.push({ rule, severity, detail });
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
    };
    const desc = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${(el.getAttribute('class') ?? '').split(' ').slice(0, 3).filter(Boolean).map((c) => '.' + c).join('')} "${(el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;

    // layout: no horizontal scroll
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1) add('layout/horizontal-scroll', 'error', `page is ${de.scrollWidth}px wide in a ${de.clientWidth}px viewport`);
    const scrollers = (el: Element | null) => { for (let e = el; e; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
    let clipped = 0;
    for (const el of document.querySelectorAll('main *')) {
      if (!vis(el)) continue; const r = el.getBoundingClientRect();
      if ((r.right > innerWidth + 1 || r.left < -1) && !scrollers(el.parentElement) && clipped++ < 4) add('layout/overflow-element', 'error', `${desc(el)} spills outside the viewport (${Math.round(r.left)}..${Math.round(r.right)})`);
    }

    // a11y: names, alt, headings
    for (const el of document.querySelectorAll('a,button,select,input,textarea,[role=button],summary')) {
      if (!vis(el)) continue;
      const inp = el as HTMLInputElement;
      const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || (el.textContent ?? '').trim() || el.querySelector('img[alt]:not([alt=""])') || (inp.labels && inp.labels.length) || (el.tagName === 'INPUT' && inp.placeholder);
      if (!labelled) add('a11y/no-accessible-name', 'error', desc(el));
    }
    for (const img of document.querySelectorAll('img')) if (!img.hasAttribute('alt')) add('a11y/img-alt', 'error', desc(img));
    const heads = [...document.querySelectorAll('h1,h2,h3,h4')].filter(vis);
    const h1s = heads.filter((h) => h.tagName === 'H1').length;
    if (h1s !== 1) add('a11y/one-h1', 'error', `${h1s} h1 elements`);
    let prev = 0; for (const h of heads) { const l = Number(h.tagName[1]); if (prev && l > prev + 1) add('a11y/heading-skip', 'warn', `h${prev} then h${l}: ${desc(h)}`); prev = l; }
    if (!document.querySelector('meta[name=viewport]')) add('a11y/viewport-meta', 'error', 'missing viewport meta');
    if (/maximum-scale=1|user-scalable=no/.test(document.querySelector('meta[name=viewport]')?.getAttribute('content') ?? '')) add('a11y/zoom-disabled', 'error', 'pinch zoom is disabled');
    if (!document.title.trim()) add('a11y/title', 'error', 'empty document title');

    // touch targets: 44px on phones (a smaller visible control must have padding that reaches 44)
    if (mobile) {
      let n = 0;
      for (const el of document.querySelectorAll('a,button,select,input:not([type=hidden]),[role=button],[role=tab],summary')) {
        if (!vis(el)) continue; const t = el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? (el.closest('label') ?? el) : el; // a checkbox is tapped through its label
        const r = t.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight * 6) continue;
        if (Math.min(r.width, r.height) < 44 && !(r.width >= 44 && r.height >= 36) && n++ < 12) add('touch/target-size', 'warn', `${desc(el)} is ${Math.round(r.width)}x${Math.round(r.height)}px`);
      }
    }

    // typography: nothing under 12px; contrast of every text node
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const ctx = cv.getContext('2d', { willReadFrequently: true })!;
    const rgba = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const lum = ([r, g, b]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const over = (top: number[], bot: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
    const rootStyle = getComputedStyle(document.documentElement);
    const bgOf = (el: Element): number[][] => {
      // returns the possible backgrounds (two for a gradient band)
      let layers: number[][][] = [];
      for (let e: Element | null = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage.includes('gradient')) { layers.push([rgba(rootStyle.getPropertyValue('--header-from').trim()), rgba(rootStyle.getPropertyValue('--header-to').trim())]); break; }
        const c = rgba(s.backgroundColor); if (c[3] > 0) { layers.push([c]); if (c[3] >= 1) break; }
      }
      // text with no background of its own that sits on the header band (a heading pulled up by the overlap) is on the gradient
      if (layers.length === 0) {
        const rr = el.getBoundingClientRect();
        const under = document.elementsFromPoint(rr.left + Math.min(rr.width, 40) / 2, rr.top + rr.height / 2).some((e) => e.matches('.rm-header') && !e.contains(el));
        if (under) layers.push([rgba(rootStyle.getPropertyValue('--header-from').trim()), rgba(rootStyle.getPropertyValue('--header-to').trim())]);
      }
      let acc: number[][] = [rgba(getComputedStyle(document.body).backgroundColor).map((v, i) => (i === 3 ? 1 : v))];
      for (const l of layers.reverse()) acc = l.flatMap((top) => acc.map((b) => over(top, b)));
      return acc;
    };
    const seen = new Set<string>(); let small = 0, low = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = (n.textContent ?? '').trim(); const el = n.parentElement;
      if (!t || !el || !vis(el) || el.closest('script,style,noscript,svg') || el.id.startsWith('recharts_measurement')) continue;
      const s = getComputedStyle(el); const px = parseFloat(s.fontSize); const bold = Number(s.fontWeight) >= 700;
      if (px < 12 && small++ < 5) add('type/min-size', 'warn', `${px}px text: ${desc(el)}`);
      const fg = rgba(s.color); const key = `${s.color}|${bgOf(el).map((b) => b.join()).join('/')}|${px}`;
      if (seen.has(key)) continue; seen.add(key);
      const large = px >= 24 || (px >= 18.66 && bold);
      const need = large ? 3 : 4.5;
      const worst = Math.min(...bgOf(el).map((b) => ratio(over(fg, b), b)));
      if (worst < need && low++ < 8) add('a11y/contrast', 'warn', `${worst.toFixed(2)}:1 (needs ${need}) ${desc(el)}`);
    }

    // text must not sit on top of other text (a grid squeezed until its labels collide)
    const shown = (e: Element) => { // what the user can actually see: not under a modal overlay, not inside a closed <details>, not aria-hidden
      if (e.closest('[aria-hidden=true], details:not([open]) > :not(summary)')) return false;
      const r = e.getBoundingClientRect(); const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 8))));
      return r.top >= innerHeight || r.bottom <= 0 ? true : !top || e.contains(top) || top.contains(e);
    };
    const leaves = [...document.querySelectorAll('main *, body > div *')].filter((e) => e.children.length === 0 && (e.textContent ?? '').trim().length > 1 && !e.closest('svg') && vis(e) && shown(e));
    // Compare line boxes, not bounding boxes: an inline span that wraps has a bounding box covering both lines and its neighbours.
    // Ignore text clipped away by an ancestor with overflow hidden (a truncated name), since nobody sees it.
    const clippedAway = (e: Element, q: DOMRect) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflow; if (o !== 'visible') { const pr = p.getBoundingClientRect(); if (q.left >= pr.right - 1 || q.right <= pr.left + 1 || q.top >= pr.bottom - 1 || q.bottom <= pr.top + 1) return true; } } return false; };
    const boxes = leaves.flatMap((e) => [...e.getClientRects()].filter((r) => r.width > 4 && r.height > 4 && !clippedAway(e, r)).map((r) => ({ e, r })));
    let collisions = 0;
    for (let i = 0; i < boxes.length && collisions < 4; i++) for (let j = i + 1; j < boxes.length && collisions < 4; j++) {
      if (boxes[i].e === boxes[j].e) continue;
      const a = boxes[i].r, b = boxes[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2 && (w * h) / Math.min(a.width * a.height, b.width * b.height) > 0.25) { collisions++; add('layout/text-overlap', 'error', `"${(boxes[i].e.textContent ?? '').trim().slice(0, 24)}" overlaps "${(boxes[j].e.textContent ?? '').trim().slice(0, 24)}"`); }
    }

    // inputs: placeholder text must be readable against the field's own background
    for (const el of document.querySelectorAll('input[placeholder],textarea[placeholder]')) {
      if (!vis(el)) continue;
      const ph = rgba(getComputedStyle(el, '::placeholder').color);
      const worst = Math.min(...bgOf(el).map((b) => ratio(over(ph, b), b)));
      if (worst < 4.5) add('a11y/placeholder-contrast', 'error', `${worst.toFixed(2)}:1 placeholder in ${desc(el)}`);
    }
    // theme: with no saved choice the app follows the system setting, and the canvas matches the class
    const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark !== sysDark) add('theme/follows-system', 'error', `system is ${sysDark ? 'dark' : 'light'} but the page is ${isDark ? 'dark' : 'light'}`);
    const canvas = rgba(getComputedStyle(document.body).backgroundColor);
    if ((lum(canvas) < 0.2) !== isDark) add('theme/canvas', 'error', `page background does not match the ${isDark ? 'dark' : 'light'} theme`);
    // pulling past the top edge shows the html background: it must be the header colour, not the page colour
    const htmlBg = rgba(getComputedStyle(document.documentElement).backgroundColor);
    const hdr = rgba(rootStyle.getPropertyValue('--header-from').trim());
    if (htmlBg.slice(0, 3).join() !== hdr.slice(0, 3).join()) add('layout/overscroll-colour', 'error', 'html background is not the header colour, so pulling past the top shows a different colour');

    // nothing hidden behind the fixed tab bar once scrolled to the end
    const nav = document.querySelector('nav[aria-label=Main]');
    if (mobile && nav && vis(nav)) {
      scrollTo(0, document.body.scrollHeight);
      const top = nav.getBoundingClientRect().top; let lowest = 0;
      for (const el of document.querySelectorAll('main *')) { if (vis(el)) lowest = Math.max(lowest, el.getBoundingClientRect().bottom); }
      if (lowest > top + 1) add('layout/hidden-behind-nav', 'error', `content reaches ${Math.round(lowest)}px but the tab bar starts at ${Math.round(top)}px`);
      scrollTo(0, 0);
    }
    // consistency: the right navigation for the width
    const side = document.querySelector('aside'); const bottom = document.querySelector('nav[aria-label=Main]');
    if (mobile && !(bottom && vis(bottom))) add('consistency/bottom-nav', 'error', 'bottom tab bar missing on a phone');
    if (!mobile && !(side && vis(side))) add('consistency/sidebar', 'error', 'sidebar missing on a wide screen');
    if (!mobile && bottom && vis(bottom)) add('consistency/bottom-nav', 'error', 'bottom tab bar should be hidden on wide screens');
    return out;
  }, { mobile });

  const findings = raw.map((f) => ({ ...f, project: info.project.name, page: label }));
  if (findings.length) appendFileSync('e2e-results/findings.ndjson', findings.map((f) => JSON.stringify(f)).join('\n') + '\n');
  return findings;
}
