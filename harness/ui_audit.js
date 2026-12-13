/* Run inside the isolated screenshot page. Audit rendered text, including below the fold. */
() => {
  const style = e => getComputedStyle(e);
  const rgba = value => value.match(/[\d.]+/g).map(Number);
  function over(front, back) {
    const alpha = front[3] ?? 1;
    return front.slice(0, 3).map((channel, i) => channel * alpha + back[i] * (1 - alpha));
  }
  function light(rgb) {
    const channels = rgb.map(channel => {
      const s = channel / 255;
      return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
    });
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  }
  const issues = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let minimum = Infinity;
  let count = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!(el instanceof HTMLElement) || !node.textContent.trim() ||
        el.closest('script, style, option, .sr-only, [aria-hidden=true], [disabled]') ||
        !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const range = new Range();
    range.selectNode(node);
    if (!range.getBoundingClientRect().width) continue;
    let background = [255, 255, 255];
    const layers = [];
    for (let p = el; p; p = p.parentElement) layers.unshift(style(p));
    for (const layer of layers) background = over(rgba(layer.backgroundColor), background);
    const current = style(el);
    const fg = light(over(rgba(current.color), background)), bg = light(background);
    const ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
    const px = parseFloat(current.fontSize);
    const threshold = px >= 24 || px >= 18.66 && Number(current.fontWeight) >= 700 ? 3 : 4.5;
    minimum = Math.min(minimum, ratio);
    count++;
    if (ratio < threshold) issues.add('contrast ' + ratio.toFixed(2) + ' ' + node.textContent.trim().slice(0, 48));
  }
  for (const el of document.querySelectorAll('button,a[href],summary,input,select,textarea')) {
    if (el.disabled || !el.checkVisibility({checkVisibilityCSS:true}) || el.closest('[aria-hidden=true],.sr-only')) continue;
    const hit = el.matches('input[type=checkbox],input[type=radio]') ? el.closest('label') || el : el;
    const rect = hit.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    if (rect.width < 47.9 || rect.height < 47.9) {
      issues.add('target ' + Math.round(rect.width) + 'x' + Math.round(rect.height) + ' ' +
        (hit.textContent.trim() || el.getAttribute('aria-label') || el.tagName).slice(0, 48));
    }
  }
  const layout = document.querySelector('.layout');
  if (layout) {
    const middle = layout.getBoundingClientRect();
    const header = document.querySelector('.mast').getBoundingClientRect();
    const dock = document.querySelector('.mobile-actions').getBoundingClientRect();
    if (middle.top < header.bottom - 1 || middle.bottom > dock.top + 1)
      issues.add('scroll area intersects navigation');
  }
  return { count, minimum, issues: [...issues] };
}
