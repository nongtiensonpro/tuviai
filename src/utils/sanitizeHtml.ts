const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'video',
  'audio',
  'canvas',
  'template',
  'noscript',
]);

const ALLOWED_TAGS = new Set([
  'details',
  'summary',
  'div',
  'section',
  'article',
  'header',
  'footer',
  'p',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'small',
  'mark',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'code',
  'pre',
  'svg',
  'g',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'ellipse',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
]);

const ALLOWED_ATTRIBUTES = new Set([
  'class',
  'title',
  'open',
  'colspan',
  'rowspan',
  'scope',
  'role',
  'aria-label',
  'viewbox',
  'viewBox',
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'opacity',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'points',
  'transform',
  'offset',
  'stop-color',
  'stop-opacity',
]);

const SAFE_CLASS_TOKEN = /^[a-zA-Z0-9_:\-\[\]\/.%]+$/;

function stripUnsafeAttributes(element: Element): void {
  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name;
    const normalizedName = name.toLowerCase();

    if (
      normalizedName.startsWith('on')
      || normalizedName === 'style'
      || normalizedName === 'src'
      || normalizedName === 'href'
      || normalizedName === 'xlink:href'
      || normalizedName === 'srcdoc'
      || normalizedName === 'formaction'
      || !ALLOWED_ATTRIBUTES.has(name)
    ) {
      element.removeAttribute(name);
      continue;
    }

    if (normalizedName === 'class') {
      const safeClasses = attribute.value
        .split(/\s+/)
        .filter((token) => SAFE_CLASS_TOKEN.test(token));

      if (safeClasses.length > 0) {
        element.setAttribute('class', safeClasses.join(' '));
      } else {
        element.removeAttribute('class');
      }
    }
  }
}

function cleanNode(node: Node): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 8) {
      child.remove();
      continue;
    }

    if (child.nodeType !== 1) {
      continue;
    }

    const element = child as Element;
    const tagName = element.tagName.toLowerCase();

    if (BLOCKED_TAGS.has(tagName)) {
      element.remove();
      continue;
    }

    cleanNode(element);

    if (!ALLOWED_TAGS.has(tagName)) {
      const parent = element.parentNode;
      if (!parent) {
        continue;
      }

      while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
      }
      parent.removeChild(element);
      continue;
    }

    stripUnsafeAttributes(element);
  }
}

/**
 * Làm sạch HTML do AI trả về trước khi render.
 * Cho phép các thẻ trình bày an toàn (details/summary, bảng, SVG cơ bản)
 * và loại bỏ script, thuộc tính sự kiện, style, link và form controls.
 */
export function sanitizeAiHtml(html: string): string {
  if (!html) {
    return '';
  }

  if (typeof DOMParser === 'undefined') {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const parser = new DOMParser();
  const documentNode = parser.parseFromString(
    `<body><div id="__tuviai_ai_html_root__">${html}</div></body>`,
    'text/html',
  );
  const root = documentNode.getElementById('__tuviai_ai_html_root__');

  if (!root) {
    return '';
  }

  cleanNode(root);
  return root.innerHTML;
}
