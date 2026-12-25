/**
 * @fileoverview Regression tests for Batch D6 Item 2 (T3_ts_dui-S11-01): DynamicComponent real template sanitization & CSTI/XSS defense.
 * @zh Batch D6 第 2 项（T3_ts_dui-S11-01）回归测试：验证 `DynamicComponent` 真实模板净化及 XSS/CSTI 攻击拦截。
 */

import '@angular/compiler';
import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DynamicModule } from './dynamic.module';
import { SafeurlPipe } from './safeurl.pipe';

@Component({
  standalone: false,
  template: `<dui-dynamic [tmpl]="tmpl" [data]="data" [extraImports]="extraImports"></dui-dynamic>`,
})
class DynamicSecurityHostComponent {
  tmpl = '';
  data: Record<string, unknown> = {
    title: '  Quarterly Report  ',
    show: true,
    mode: 'alpha',
    key: 'constructor',
    items: ['cpu', 'mem', 'disk'],
    fn: () => {
      Reflect.set(globalThis, '__d6_r2_fn_called', true);
      return 'PWNED';
    },
    html: '<img src=x onerror=alert(1)>',
    url: 'https://example.com/report',
  };
  extraImports: ReadonlyArray<Type<unknown>> = [];
}

describe('DynamicComponent template sanitization (D6 T3_ts_dui-S11-01)', () => {
  beforeEach(async () => {
    Reflect.deleteProperty(globalThis, '__d6_r2_pwn');
    Reflect.deleteProperty(globalThis, '__d6_r2_fn_called');
    await TestBed.configureTestingModule({
      imports: [DynamicModule],
      declarations: [DynamicSecurityHostComponent],
    }).compileComponents();
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, '__d6_r2_pwn');
    Reflect.deleteProperty(globalThis, '__d6_r2_fn_called');
  });

  it('positive: renders legitimate Angular interpolations, directives, safe URLs, safe inline styles, literal indexing, whitelisted methods, and @if/@for/@switch control flow', () => {
    const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
    fixture.componentInstance.tmpl =
      `<div class="safe-card" style="color: green">` +
      `<h3 *ngIf="data.show">{{ data.title.trim() | uppercase }}</h3>` +
      `<span class="lit-idx">{{ data.items[0] }}|{{ data['mode'] }}|{{ data?.['mode'] }}</span>` +
      `<span class="safe-method">{{ data.items.slice(0, 2).join(', ') }}</span>` +
      `<span class="email-text">ops@example.com</span>` +
      `@if (data.show) { <span class="cf-if">{{ data.title?.trim() }}</span> } @else { <span class="cf-else">hidden</span> }` +
      `@for (item of data.items; track $index) { <em class="cf-for">{{ item }}</em> } @empty { <em>none</em> }` +
      `@switch (data.mode) { @case ('alpha') { <b class="cf-switch">ALPHA_MODE</b> } @default { <b>OTHER</b> } }` +
      `<a class="safe-link" href="https://example.com/ok">Open</a>` +
      `<img class="safe-img" src="data:image/png;base64,iVBORw0KGgo=" alt="thumb">` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.safe-card')?.getAttribute('style')).toContain('color: green');
    expect(el.querySelector('h3')?.textContent?.trim()).toBe('QUARTERLY REPORT');
    expect(el.querySelector('.lit-idx')?.textContent?.trim()).toBe('cpu|alpha|alpha');
    expect(el.querySelector('.safe-method')?.textContent?.trim()).toBe('cpu, mem');
    expect(el.querySelector('.email-text')?.textContent?.trim()).toBe('ops@example.com');
    expect(el.querySelector('.cf-if')?.textContent?.trim()).toBe('Quarterly Report');
    expect(el.querySelector('.cf-else')).toBeNull();
    expect(Array.from(el.querySelectorAll('.cf-for')).map((n) => n.textContent?.trim())).toEqual(['cpu', 'mem', 'disk']);
    expect(el.querySelector('.cf-switch')?.textContent?.trim()).toBe('ALPHA_MODE');
    expect(el.querySelector('.safe-link')?.getAttribute('href')).toBe('https://example.com/ok');
    expect(el.querySelector('.safe-img')?.getAttribute('src')).toContain('data:image/png;base64');
    fixture.destroy();
  });

  it('negative: strips script/style/svg/iframe/dui-dynamic tags, inline on* handlers, and dangerous URLs', () => {
    const origTransform = SafeurlPipe.prototype.transform;
    let safeUrlCalls = 0;
    SafeurlPipe.prototype.transform = function (value: unknown, type: string) {
      safeUrlCalls++;
      return origTransform.call(this, value, type);
    };
    try {
      const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
      fixture.componentInstance.tmpl =
        `<div class="victim">` +
        `<script>window.__d6_xss = 1;</script>` +
        `<style>body { display: none !important; }</style>` +
        `<iframe src="https://evil.test"></iframe>` +
        `<svg onload="alert(1)"><set attributeName="href" to="javascript:alert(1)"></set></svg>` +
        `<dui-dynamic [tmpl]="data.html"></dui-dynamic>` +
        `<img class="img-test" src="x" onerror="window.__d6_xss = 2">` +
        `<a class="bad-link-1" href="javascript:alert(1)">bad1</a>` +
        `<a class="bad-link-2" href="&#106;avascript:alert(1)">bad2</a>` +
        `<a class="bad-link-3" href="data:text/html,<script>alert(1)</script>">bad3</a>` +
        `</div>`;
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(safeUrlCalls).toBe(0);
      expect(el.querySelector('script')).toBeNull();
      expect(el.querySelector('style')).toBeNull();
      expect(el.querySelector('iframe')).toBeNull();
      expect(el.querySelector('svg')).toBeNull();
      expect(el.querySelector('.victim dui-dynamic')).toBeNull();
      expect(el.querySelector('.img-test')?.getAttribute('onerror')).toBeNull();
      expect(el.querySelector('.bad-link-1')?.getAttribute('href')).toBeNull();
      expect(el.querySelector('.bad-link-2')?.getAttribute('href')).toBeNull();
      expect(el.querySelector('.bad-link-3')?.getAttribute('href')).toBeNull();

      fixture.destroy();
    } finally {
      SafeurlPipe.prototype.transform = origTransform;
    }
  });

  it('negative: blocks Angular event bindings, [innerHTML], prototype CSTI, entity-encoded braces, and safeurl pipe', () => {
    const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
    fixture.componentInstance.extraImports = [SafeurlPipe];
    fixture.componentInstance.tmpl =
      `<div class="csti-box">` +
      `<button class="csti-btn" (click)="$event.target.ownerDocument.defaultView.alert(1)" on-mouseover="alert(2)">Click</button>` +
      `<div class="raw-html" [innerHTML]="data.html"></div>` +
      `<span class="proto-csti">{{ ''.constructor.constructor('globalThis.__d6_r2_pwn = 1')() }}</span>` +
      `<span class="entity-csti">&#123;&#123; ''.constructor.constructor('globalThis.__d6_r2_pwn = 2')() &#125;&#125;</span>` +
      `<span class="pipe-bypass">{{ data.html | safeurl:'html' }}</span>` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector('.csti-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(() => btn.click()).not.toThrow();

    expect(Reflect.get(globalThis, '__d6_r2_pwn')).toBeUndefined();
    expect(el.querySelector('.raw-html')?.innerHTML).toBe('');
    expect(el.querySelector('.proto-csti')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.entity-csti')?.textContent?.trim()).not.toContain('function');
    expect(el.querySelector('.pipe-bypass')?.textContent?.trim()).toBe('');
    fixture.destroy();
  });

  it('negative (R2-1): prevents tag-drop, entity-drop, and comment-drop recombination in text and attributes', () => {
    const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
    fixture.componentInstance.tmpl =
      `<div class="recomb-box">` +
      `<<script></script>img class="recomb-img" src=x onerror="globalThis.__d6_r2_pwn = 10">` +
      `<<script></script>script>globalThis.__d6_r2_pwn = 11<</script>/script>` +
      `<span class="recomb-brace">{<script></script>{ ''.constructor.constructor('globalThis.__d6_r2_pwn = 12')() }}</span>` +
      `<span class="recomb-entity-text">{&lcub;{ ''.constructor.constructor('globalThis.__d6_r2_pwn = 13')() }}</span>` +
      `<span class="recomb-entity-attr" title="{&lcub;{ ''.constructor.constructor('globalThis.__d6_r2_pwn = 14')() }}">attr</span>` +
      `<span class="recomb-entity-single" title='{&lcub;{ "".constructor.constructor("globalThis.__d6_r2_pwn = 15")() }}'>attr2</span>` +
      `<span class="recomb-at">@<script></script>if (''.constructor.constructor('globalThis.__d6_r2_pwn = 16')()) { hi }</span>` +
      `<<!-- -->img class="recomb-comment-img" src=x onerror="globalThis.__d6_r2_pwn = 17">` +
      `<span class="recomb-comment-brace">{<!-- -->{ ''.constructor.constructor('globalThis.__d6_r2_pwn = 18')() }}</span>` +
      `<span class="recomb-comment-at">@<!-- -->if (''.constructor.constructor('globalThis.__d6_r2_pwn = 19')()) { hi }</span>` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(Reflect.get(globalThis, '__d6_r2_pwn')).toBeUndefined();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('script')).toBeNull();
    expect(el.querySelector('.recomb-brace')?.textContent).toContain('{{');
    expect(el.querySelector('.recomb-entity-text')?.textContent).toContain('{{{');
    expect(el.querySelector('.recomb-entity-attr')?.getAttribute('title')).toContain('{{{');
    expect(el.querySelector('.recomb-entity-single')?.getAttribute('title')).toContain('{{{');
    expect(el.querySelector('.recomb-at')?.textContent).toContain('@if');
    expect(el.querySelector('.recomb-comment-brace')?.textContent).toContain('{{');
    expect(el.querySelector('.recomb-comment-at')?.textContent).toContain('@if');
    fixture.destroy();
  });

  it('negative (R2-2): blocks Angular SafeCall ?.(), computed string-concatenation indexing, unicode escape keys, and dynamic variable keys', () => {
    const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
    fixture.componentInstance.tmpl =
      `<div class="expr-bypass-box">` +
      `<span class="safecall-concat">{{ ''['con'+'structor']['con'+'structor']?.('globalThis.__d6_r2_pwn = 20')?.() }}</span>` +
      `<span class="safecall-direct">{{ data?.fn?.('arg') }}</span>` +
      `<span class="safecall-prop">{{ data.fn?.() }}</span>` +
      `<span class="unicode-key">{{ ''['\\u0063onstructor'] }}</span>` +
      `<span class="dynamic-key">{{ data[data.key] }}</span>` +
      `<span class="grouped-call">{{ (data.fn)() }}</span>` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(Reflect.get(globalThis, '__d6_r2_pwn')).toBeUndefined();
    expect(Reflect.get(globalThis, '__d6_r2_fn_called')).toBeUndefined();
    expect(el.querySelector('.safecall-concat')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.safecall-direct')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.safecall-prop')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.unicode-key')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.dynamic-key')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.grouped-call')?.textContent?.trim()).toBe('');
    fixture.destroy();
  });

  it('negative (R2-3): neutralizes Angular 18-22 @let and @defer CSTI payloads and unsafe @if/@for headers', () => {
    const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
    fixture.componentInstance.tmpl =
      `<div class="cf-attack-box">` +
      `<span class="at-let">@let pwn = ''.constructor.constructor('globalThis.__d6_r2_pwn = 30')(); {{ pwn }}</span>` +
      `<span class="at-let-ent">&#64;let pwn2 = ''.constructor.constructor('globalThis.__d6_r2_pwn = 35')(); &commat;let pwn3 = 1;</span>` +
      `<span class="at-defer">@defer (when ''.constructor.constructor('globalThis.__d6_r2_pwn = 31')()) { <b class="defer-inner">hi</b> }</span>` +
      `<span class="at-defer-ent">&commat;defer (when ''.constructor.constructor('globalThis.__d6_r2_pwn = 36')()) { hi }</span>` +
      `@if (data.show) { <span class="nested-defer">@defer (when ''.constructor.constructor('globalThis.__d6_r2_pwn = 32')()) { nested }</span> }` +
      `@if (''.constructor.constructor('globalThis.__d6_r2_pwn = 33')()) { <span class="bad-if">nope</span> } @else { <span class="safe-else">fallback</span> }` +
      `@for (x of ''.constructor.constructor('globalThis.__d6_r2_pwn = 34')(); track $index) { <span class="bad-for">{{ x }}</span> }` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(Reflect.get(globalThis, '__d6_r2_pwn')).toBeUndefined();
    expect(el.querySelector('.at-let')?.textContent).toContain('@let pwn');
    expect(el.querySelector('.at-let-ent')?.textContent).toContain('@let pwn2');
    expect(el.querySelector('.at-defer')?.textContent).toContain('@defer');
    expect(el.querySelector('.at-defer-ent')?.textContent).toContain('@defer');
    expect(el.querySelector('.nested-defer')?.textContent).toContain('@defer');
    expect(el.querySelector('.bad-if')).toBeNull();
    expect(el.querySelector('.safe-else')?.textContent?.trim()).toBe('fallback');
    expect(el.querySelector('.bad-for')).toBeNull();
    fixture.destroy();
  });
});
