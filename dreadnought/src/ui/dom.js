// Small DOM helpers shared by the HUD modules: build once, then write only on change.

export function el(tag, className, parent, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

// Writes text only when it differs from what was written last time.
export function setText(node, text) {
  if (node.__text !== text) {
    node.__text = text;
    node.textContent = text;
  }
}

// Toggles a class only when the wanted state differs from the cached one.
export function setClass(node, name, on) {
  const key = '__cls_' + name;
  if (node[key] !== on) {
    node[key] = on;
    node.classList.toggle(name, on);
  }
}

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : Number.isFinite(v) ? v : 0;
}
