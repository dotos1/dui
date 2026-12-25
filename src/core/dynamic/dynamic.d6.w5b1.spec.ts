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
    title: 'Quarterly Report',
    show: true,
    html: '<img src=x onerror=alert(1)>',
    url: 'https://example.com/report',
  };
  extraImports: ReadonlyArray<Type<unknown>> = [];
}

describe('DynamicComponent template sanitization (D6 T3_ts_dui-S11-01)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicModule],
      declarations: [DynamicSecurityHostComponent],
    }).compileComponents();
  });

  it('positive: renders legitimate Angular interpolations, directives, safe URLs, and safe inline styles', () => {
    const fixture = TestBed.createComponent(DynamicSecurityHostComponent);
    fixture.componentInstance.tmpl =
      `<div class="safe-card" style="color: green">` +
      `<h3 *ngIf="data.show">{{ data.title | uppercase }}</h3>` +
      `<a class="safe-link" href="https://example.com/ok">Open</a>` +
      `<img class="safe-img" src="data:image/png;base64,iVBORw0KGgo=" alt="thumb">` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.safe-card')?.getAttribute('style')).toContain('color: green');
    expect(el.querySelector('h3')?.textContent?.trim()).toBe('QUARTERLY REPORT');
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
      `<span class="proto-csti">{{ ''.constructor.constructor('alert(1)')() }}</span>` +
      `<span class="entity-csti">&#123;&#123; ''.constructor.constructor('alert(1)')() &#125;&#125;</span>` +
      `<span class="pipe-bypass">{{ data.html | safeurl:'html' }}</span>` +
      `</div>`;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector('.csti-btn') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(() => btn.click()).not.toThrow();

    expect(el.querySelector('.raw-html')?.innerHTML).toBe('');
    expect(el.querySelector('.proto-csti')?.textContent?.trim()).toBe('');
    expect(el.querySelector('.entity-csti')?.textContent?.trim()).not.toContain('function');
    expect(el.querySelector('.pipe-bypass')?.textContent?.trim()).toBe('');
    fixture.destroy();
  });
});
