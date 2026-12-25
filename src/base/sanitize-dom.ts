/**
 * @fileoverview Module `src/base/sanitize-dom.ts` providing sanitize dom definitions and implementation.
 * @zh 模块文件 `src/base/sanitize-dom.ts`，提供sanitizeDOM节点相关的定义与实现。
 */

/*
 * HTML / SVG 片段的 DOM 级净化 —— `SanitizeHtmlPipe`(idos Jupyter 的 markdown 与
 * 输出都走它)和 inline-svg 的 `SVGCacheService` 共用。
 *
 * b8c5e5c 复核:那次提交用正则改字符串,两个毛病:
 *   1. 误伤正文。`\son\w+\s*=` 不知道自己在标签里还是在文本里,
 *      `set onset = 5 ms` 被删成 `set ms`;属性值里出现 ` onx=` 也会被切开,
 *      剩下半截引号把后面的属性全吞掉。
 *   2. 拦不全。`java\tscript:`、`&#106;avascript:`、`<svg><set attributeName=href
 *      to="javascript:…">` 都能绕过去;SVG 那边又是先 innerHTML 再净化,
 *      插进活文档那一刻 `<img onerror>` 已经执行了。
 * 所以改成:在 DOMParser 解析出来的**惰性文档**里改 DOM(不执行脚本、不加载
 * 资源),属性值已经过实体解码,比较的是浏览器最终会用的那个值。
 *
 * 这不是 DOMPurify 那样的白名单净化器,只拦下面列出的几类;style 属性与
 * <style> 元素按约定保留(Jupyter 的 DataFrame 输出、图标配色都靠它)。
 */

/**
 * Constant/variable `FORBIDDEN_TAGS` defining forbidden tags in `src/base`.
 * 整个删除的元素(连同子树)。
 * @zh 整个删除的元素(连同子树)。
 */
const FORBIDDEN_TAGS = [
  'script', 'iframe', 'object', 'embed',
  'base', 'meta', 'link', 'frame', 'frameset', 'applet',
  // 惰性文档按「脚本关闭」解析 noscript/noembed/noframes,里面当标记;插回活文档
  // (脚本开启)时它们的内容按原始文本解析 —— 两次解析结果不同,
  // `<noscript><p title="</noscript><img onerror=…>">` 就是这样复活的(mXSS)。
  'noscript', 'noembed', 'noframes',
];

/**
 * 整个删除元素的快速小写查找表。
 * @zh 整个删除元素的快速小写查找表。
 */
const FORBIDDEN_TAG_SET = new Set<string>(FORBIDDEN_TAGS);

/**
 * 图标 SVG 里额外删除的元素。foreignObject 可以嵌任意 HTML,图标用不到。
 * @zh 图标 SVG 里额外删除的元素。foreignObject 可以嵌任意 HTML,图标用不到。
 */
const SVG_FORBIDDEN_TAGS = ['foreignObject'];

/**
 * 图标 SVG 额外删除元素的小写查找表。
 * @zh 图标 SVG 额外删除元素的小写查找表。
 */
const SVG_FORBIDDEN_TAG_SET = new Set<string>(SVG_FORBIDDEN_TAGS.map((t: string) => t.toLowerCase()));

/**
 * 值会被当成 URL 打开 / 提交的属性本地名集合（不依赖命名空间前缀）。
 * @zh 值会被当成 URL 打开 / 提交的属性本地名集合（不依赖命名空间前缀）。
 */
const URL_ATTR_LOCAL_NAMES = new Set<string>([
  'href', 'src', 'action', 'formaction', 'data', 'poster', 'background', 'dynsrc', 'lowsrc', 'ping',
]);

/**
 * 能在运行时改写别的属性或触发事件的 SVG 动画元素（全部直接移除）。
 * @zh 能在运行时改写别的属性或触发事件的 SVG 动画元素（全部直接移除）。
 */
const SVG_ANIMATION_TAGS = ['animate', 'set', 'animatemotion', 'animatetransform', 'animatecolor', 'discard'];

/**
 * SVG 动画元素的小写查找表。
 * @zh SVG 动画元素的小写查找表。
 */
const SVG_ANIMATION_TAG_SET = new Set<string>(SVG_ANIMATION_TAGS);

/**
 * SVG / MathML 命名空间下禁止保留的原始文本与 mXSS 高危标签。
 * @zh SVG / MathML 命名空间下禁止保留的原始文本与 mXSS 高危标签。
 */
const FOREIGN_RAW_TEXT_TAGS = new Set<string>([
  'textarea', 'title', 'xmp', 'plaintext', 'annotation-xml',
]);

/**
 * Constant/variable `SVG_NS` defining svg ns in `src/base`.
 * @zh 常量/变量 `SVG_NS`，定义 `src/base` 中的SVG矢量图NS。
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Constant/variable `MATHML_NS` defining mathml ns in `src/base`.
 * @zh 常量/变量 `MATHML_NS`，定义 `src/base` 中的 MathML 命名空间。
 */
const MATHML_NS = 'http://www.w3.org/1998/Math/MathML';

/**
 * 允许的安全位图 data URI 白名单（不含可执行的 image/svg+xml 或 text/html）。
 * @zh 允许的安全位图 data URI 白名单（不含可执行的 image/svg+xml 或 text/html）。
 */
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|gif|webp|bmp|x-icon|vnd\.microsoft\.icon|avif)(?:;charset=[a-z0-9-]+)?(?:;base64)?,/;

// 浏览器解析 URL 前会剔掉的空白与控制字符:`java\tscript:`、`\u0001javascript:`
// 在浏览器眼里都是 javascript:。
// eslint-disable-next-line no-control-regex
/**
 * Constant/variable `URL_IGNORED_CHARS` defining url ignored chars in `src/base`.
 * @zh 常量/变量 `URL_IGNORED_CHARS`，定义 `src/base` 中的链接地址已忽略字符。
 */
const URL_IGNORED_CHARS = /[\u0000-\u0020\u007f-\u00a0\u1680\u180e\u2000-\u200f\u2028\u2029\u205f\u3000\ufeff]/g;

/**
 * 去掉空白与控制字符后,是否是 `javascript:` / `vbscript:` 或可执行 `data:` 这类危险 URL。
 * @zh 去掉空白与控制字符后,是否是 `javascript:` / `vbscript:` 或可执行 `data:` 这类危险 URL。
 * @param value - value parameter (`string`) / URL 值参数（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
export function isScriptUrl(value: string | null | undefined): boolean {
  if (value == null) {
    return false;
  }
  const v = String(value).replace(URL_IGNORED_CHARS, '').toLowerCase();
  if (v.startsWith('javascript:') || v.startsWith('vbscript:')) {
    return true;
  }
  if (v.startsWith('data:')) {
    return !SAFE_DATA_IMAGE_RE.test(v);
  }
  return false;
}

/**
 * Executes `removeAll` to handle remove all.
 * @zh 执行 `removeAll`，用于移除全部。
 * @param root - root parameter (`ParentNode`) / 根节点参数（`ParentNode`）
 * @param selector - selector parameter (`string`) / 选择器参数（`string`）
 */
function removeAll(root: ParentNode, selector: string) {
  const found = root.querySelectorAll(selector);
  for (let i = 0; i < found.length; i++) {
    found[i].parentNode?.removeChild(found[i]);
  }
}

/**
 * Executes `removeAttributeSafe` to remove both namespaced and non-namespaced attributes.
 * @zh 执行 `removeAttributeSafe`，用于兼容命名空间与非命名空间属性的安全移除。
 * @param el - el parameter (`Element`) / DOM元素参数（`Element`）
 * @param attr - attr parameter (`Attr`) / 属性节点参数（`Attr`）
 */
function removeAttributeSafe(el: Element, attr: Attr): void {
  if (attr.namespaceURI) {
    el.removeAttributeNS(attr.namespaceURI, attr.localName);
  }
  el.removeAttribute(attr.name);
}

/**
 * Executes `isUnsafeSrcset` to detect executable URLs inside a srcset attribute.
 * @zh 执行 `isUnsafeSrcset`，用于检测 srcset 属性中是否包含危险 URL。
 * @param value - value parameter (`string`) / srcset 属性值参数（`string`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isUnsafeSrcset(value: string): boolean {
  const candidates = value.split(',');
  for (const candidate of candidates) {
    const url = candidate.trim().split(/\s+/)[0];
    if (url && isScriptUrl(url)) {
      return true;
    }
  }
  return false;
}

/**
 * Executes `cleanAttributes` to handle clean attributes.
 * @zh 执行 `cleanAttributes`，用于清理属性列表（按属性本地名与去前缀名校验）。
 * @param el - el parameter (`Element`) / DOM元素参数（`Element`）
 */
function cleanAttributes(el: Element): void {
  const attrs: Attr[] = Array.from(el.attributes);
  for (const attr of attrs) {
    const fullName = attr.name.toLowerCase();
    const localName = (attr.localName || attr.name).toLowerCase();
    const colonIdx = localName.lastIndexOf(':');
    const unprefixed = colonIdx >= 0 ? localName.slice(colonIdx + 1) : localName;

    if (fullName.startsWith('on') || localName.startsWith('on') || unprefixed.startsWith('on')) {
      removeAttributeSafe(el, attr);
    } else if (unprefixed === 'srcdoc') {
      removeAttributeSafe(el, attr);
    } else if (unprefixed === 'srcset') {
      if (isUnsafeSrcset(attr.value)) {
        removeAttributeSafe(el, attr);
      }
    } else if (URL_ATTR_LOCAL_NAMES.has(unprefixed) && isScriptUrl(attr.value)) {
      removeAttributeSafe(el, attr);
    }
  }
}

/**
 * Checks whether an element is still attached under the given root node.
 * @zh 检查元素是否仍挂载在给定根节点子树下。
 * @param el - el parameter (`Element`) / DOM元素参数（`Element`）
 * @param root - root parameter (`Element | Document | DocumentFragment`) / 根节点参数（`Element | Document | DocumentFragment`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isStillUnderRoot(el: Element, root: Element | Document | DocumentFragment): boolean {
  let cur: Node | null = el;
  while (cur) {
    if (cur === root) {
      return true;
    }
    cur = cur.parentNode;
  }
  return false;
}

/**
 * 在 root(元素、文档或 DocumentFragment)上就地净化。
 * template 的内容在单独的 DocumentFragment 里,querySelectorAll 看不到,递归进去。
 * @zh 在 root(元素、文档或 DocumentFragment)上就地净化。
 * @param root - root parameter (`Element | Document | DocumentFragment`) / 根节点参数（`Element | Document | DocumentFragment`）
 * @param svg - svg parameter (`boolean`) / 是否为 SVG 图标模式参数（`boolean`）
 */
export function sanitizeDomTree(root: Element | Document | DocumentFragment, svg = false): void {
  const tags = svg ? FORBIDDEN_TAGS.concat(SVG_FORBIDDEN_TAGS) : FORBIDDEN_TAGS;
  for (const tag of tags) {
    removeAll(root, tag);
  }
  // HTML 里不删 foreignObject:mermaid 这类图的文字标签靠它;它里面的内容照样
  // 被下面逐个元素检查。内嵌在 HTML 里的 <svg> 动画元素则全部移除。
  const all: Element[] = Array.from(root.querySelectorAll('*'));
  if ((root as Element).attributes) {
    all.unshift(root as Element);
  }
  for (const el of all) {
    if (!isStillUnderRoot(el, root)) {
      continue;
    }
    const local = (el.localName || el.tagName || '').toLowerCase();
    const isForeignNs = el.namespaceURI === SVG_NS || el.namespaceURI === MATHML_NS;

    if (
      FORBIDDEN_TAG_SET.has(local)
      || (svg && SVG_FORBIDDEN_TAG_SET.has(local))
      || SVG_ANIMATION_TAG_SET.has(local)
      || (isForeignNs && FOREIGN_RAW_TEXT_TAGS.has(local))
    ) {
      el.parentNode?.removeChild(el);
      continue;
    }
    if (isForeignNs && local === 'style') {
      // SVG/MathML 内的 <style> 允许保留样式文本，但禁止嵌套元素或 `</style` 逃逸以防 mXSS。
      if (el.children.length > 0 || /<\/style/i.test(el.textContent || '')) {
        el.parentNode?.removeChild(el);
        continue;
      }
    }
    cleanAttributes(el);
    if (local === 'template' && (el as HTMLTemplateElement).content) {
      sanitizeDomTree((el as HTMLTemplateElement).content, svg);
    }
  }
}

/**
 * 净化一段 HTML 字符串,返回净化后的 HTML。
 * 前面补一个 `<body>`:否则开头的 <style>/<meta>/<link> 会被解析器放进 <head>,
 * 序列化 body.innerHTML 时就丢了。
 * @zh 净化一段 HTML 字符串,返回净化后的 HTML。
 * @param html - html parameter (`string`) / HTML 字符串参数（`string`）
 * @returns Result of type `string` / 类型为 `string` 的返回值
 */
export function sanitizeHtmlString(html: string): string {
  if (html == null || html === '') {
    return '';
  }
  const doc = new DOMParser().parseFromString('<body>' + String(html), 'text/html');
  sanitizeDomTree(doc.body);
  return doc.body.innerHTML;
}

/**
 * 把 SVG 文本解析成净化过的 <svg> 元素(已导入当前 document,可直接插入)。
 * 先按 image/svg+xml 严格解析;不是良构 XML,或根元素不在 SVG 命名空间
 * (缺 xmlns 的片段)时,退回到 text/html 解析 —— 原来的 innerHTML 写法对这两种
 * 都宽容,图标库里有这样的文件。两种解析都在惰性文档里进行。
 * @zh 把 SVG 文本解析成净化过的 <svg> 元素(已导入当前 document,可直接插入)。
 * @param str - str parameter (`string`) / SVG 文本参数（`string`）
 * @param targetDoc - target doc parameter (`Document`) / 目标文档参数（`Document`）
 * @returns Result of type `SVGElement` / 类型为 `SVGElement` 的返回值
 */
export function parseSanitizedSvg(str: string, targetDoc: Document = document): SVGElement | null {
  const parser = new DOMParser();
  let svg: Element | null = null;
  const xml = parser.parseFromString(String(str ?? ''), 'image/svg+xml');
  const rootEl = xml.documentElement;
  if (rootEl && rootEl.namespaceURI === SVG_NS && rootEl.localName === 'svg'
    && xml.getElementsByTagName('parsererror').length === 0) {
    svg = rootEl;
  } else {
    const html = parser.parseFromString('<body>' + String(str ?? ''), 'text/html');
    svg = html.body.querySelector('svg');
  }
  if (!svg) {
    return null;
  }
  sanitizeDomTree(svg, true);
  return targetDoc.importNode(svg, true) as unknown as SVGElement;
}
