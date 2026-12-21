// Splits icon.svg into its top-level part groups: [{name, art}] in draw order.
'use strict';

function svgParts(text) {
  const body = text.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  const parts = [];
  let m, depth = 0, open = null;
  while ((m = re.exec(body))) {
    const [tag, close, , attrs, selfClose] = m;
    if (close) {
      depth--;
      if (depth === 1 && open) {
        parts.push({ name: open.name, art: body.slice(open.from, m.index).trim() });
        open = null;
      }
      continue;
    }
    if (depth === 1 && !selfClose) {
      const id = /\bid\s*=\s*"part-([^"]+)"/.exec(attrs);
      if (id) open = { name: id[1], from: m.index + tag.length };
    }
    if (!selfClose) depth++;
  }
  return parts;
}

module.exports = { svgParts };
