/**
 * @fileoverview Shared AMD loader bootstrap for Monaco, coordinated through a page-wide key.
 * @zh 模块文件 `src/ux/code-editor/monaco-amd-loader.ts`：页面级共用的 Monaco AMD 加载器引导。
 */

/** Monaco 的 AMD 加载器（`vs/loader.js` 挂到 window 上的 `require`）的最小形状。 */
export interface MonacoAmdRequire {
  (deps: string[], cb: () => void, errback?: (e: unknown) => void): void;
  config(c: unknown): void;
  /** 当前配置（Monaco 自带加载器有，别家的 AMD 加载器不一定有） */
  getConfig?(): unknown;
  /** 清掉已登记的模块与配置（同上） */
  reset?(): void;
}

/**
 * 页面级共享键。dui 的 td-code-editor 和 duix 的 Monaco 组件都通过它协调：谁先需要加载器谁注入一次
 * `loader.js` 并配 `vs` 路径，后来的直接等同一个 Promise。原来两边各自在「没有 window.require」时注入，
 * 同一页同时有两种编辑器时第二次执行报 `Identifier '_amdLoaderGlobal' has already been declared`。
 * duix 侧按同一键名实现同一协议（不依赖本函数，避免要求 dui 的最低版本）。
 */
export const MONACO_AMD_LOADER_KEY = '__dotosMonacoAmdLoader';

/** Monaco 资源的缺省位置，与 duix 的 MonacoEditorModule 缺省（`./assets/monaco/min/vs`）一致。 */
export const DEFAULT_MONACO_VS_PATH = 'assets/monaco/min/vs';

/**
 * 确保页面上有 Monaco 的 AMD 加载器。已有（任何来源）就直接用；否则注入一次 `<vsPath>/loader.js` 并配置 `vs` 路径。
 * @zh 确保页面上有且只有一个 Monaco AMD 加载器。
 * @param vsPath - Monaco `vs` 目录的地址 / Monaco `vs` 目录的地址
 * @returns 加载器（`window.require`）
 */
export function ensureMonacoAmdLoader(vsPath: string = DEFAULT_MONACO_VS_PATH): Promise<MonacoAmdRequire> {
  const pending: unknown = Reflect.get(globalThis, MONACO_AMD_LOADER_KEY);
  if (pending instanceof Promise) {
    return forgetOnFailure(pending);
  }
  const existing: unknown = Reflect.get(globalThis, 'require');
  let p: Promise<MonacoAmdRequire>;
  if (isAmdRequire(existing)) {
    p = Promise.resolve(existing);
  } else {
    const path = vsPath.replace(/\/+$/, '');
    p = new Promise<MonacoAmdRequire>((resolve, reject) => {
      const s = document.createElement('script');
      s.type = 'text/javascript';
      s.src = `${path}/loader.js`;
      s.addEventListener('load', () => {
        const req: unknown = Reflect.get(globalThis, 'require');
        if (!isAmdRequire(req)) {
          reject(new Error(`Monaco loader did not define require: ${s.src}`));
          return;
        }
        req.config({ paths: { vs: path } });
        resolve(req);
      });
      s.addEventListener('error', () => {
        reject(new Error(`Monaco loader not found: ${s.src}`));
      });
      document.body.appendChild(s);
    });
  }
  Reflect.set(globalThis, MONACO_AMD_LOADER_KEY, p);
  return forgetOnFailure(p);
}

/**
 * 加载失败时把共享键上的这个 Promise 摘掉，后来的编辑器才能重新加载。只摘自己这一个：
 * 键上可能已经换成别的编辑器（dui 或 duix）正在进行的重试，误删会让 loader.js 再注入一次而报重复声明。
 */
function forgetOnFailure(p: Promise<MonacoAmdRequire>): Promise<MonacoAmdRequire> {
  p.catch(() => {
    if (Reflect.get(globalThis, MONACO_AMD_LOADER_KEY) === p) {
      Reflect.deleteProperty(globalThis, MONACO_AMD_LOADER_KEY);
    }
  });
  return p;
}

/**
 * `vs/editor/editor.main` 加载失败后调用：Monaco 的加载器会记住失败的模块，再次 require 直接报错、不重新下载，
 * 必须 reset 才能重试；reset 会连配置一起清掉，所以把原配置（含 duix 设的语言与路径）放回去。
 * Monaco 其实已经可用、或加载器没有这两个方法时不动。
 */
export function resetFailedMonacoModules(req: MonacoAmdRequire): void {
  if (typeof Reflect.get(globalThis, 'monaco') === 'object' || !req.reset || !req.getConfig) {
    return;
  }
  const config = req.getConfig();
  req.reset();
  req.config(config);
}

function isAmdRequire(v: unknown): v is MonacoAmdRequire {
  return typeof v === 'function' && typeof Reflect.get(v, 'config') === 'function';
}
