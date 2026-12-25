/**
 * @fileoverview Regression tests for DynamicComponent (T3_ts_dui-S11-01): developer-authored templates compile unmodified, business data stays plain text.
 * @zh `DynamicComponent`（T3_ts_dui-S11-01）回归测试：开发人员写的模板完整生效，业务数据只作为文本输出。
 */

import '@angular/compiler';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DynamicModule } from './dynamic.module';

@Component({
  standalone: false,
  template: `<dui-dynamic [tmpl]="tmpl" [data]="data"></dui-dynamic>`,
})
class DynamicTemplateHostComponent {
  tmpl = '';
  data: Record<string, unknown> = {};
}

async function render(tmpl: string, data: Record<string, unknown>): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [DynamicModule], declarations: [DynamicTemplateHostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(DynamicTemplateHostComponent);
  fixture.componentInstance.tmpl = tmpl;
  fixture.componentInstance.data = data;
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('DynamicComponent 模板支持', () => {
  it('看板真实模板：样式里的插值与三元表达式生效', async () => {
    const el = await render(
      `<div class="card" style='border-left: 3px solid {{data.status.value=="3"?"#ff0000":data.status.value=="2"?"#00ff00":"#0000ff"}};'>` +
        `<div class="name">{{data.name}}</div><div class="bar" style="height:4px;flex:{{data.progress/100}}"></div></div>`,
      { status: { value: '2' }, name: 'W1', progress: 50 },
    );
    expect(el.querySelector<HTMLElement>('.card').style.borderLeft).toContain('rgb(0, 255, 0)');
    expect(el.querySelector('.name').textContent).toBe('W1');
    expect(el.querySelector<HTMLElement>('.bar').style.flex).toContain('0.5');
  });

  it('dotos-web 净化后下发的写法（style.属性="{{…}}"、?.）生效', async () => {
    const el = await render(
      `<div class="card" style.border-left="3px solid {{data?.COLOR}}"><b>{{data?.EXTERNAL_REFERENCE?.text}}</b><i>{{'\\u007b'}}</i></div>`,
      { COLOR: '#123456', EXTERNAL_REFERENCE: { text: 'E' } },
    );
    expect(el.querySelector<HTMLElement>('.card').style.borderLeft).toContain('rgb(18, 52, 86)');
    expect(el.querySelector('b').textContent).toBe('E');
    expect(el.querySelector('i').textContent).toBe('{');
  });

  it('事件绑定、else 模板、管道、svg、动态键名、名为 location / parent 的字段都保留', async () => {
    const opened: unknown[] = [];
    const el = await render(
      `<button (click)="data.onOpen(data.name)">打开</button>` +
        `<ng-container *ngIf="data.missing; else none"><b>有</b></ng-container><ng-template #none><b>无</b></ng-template>` +
        `<svg><circle r="4"></circle></svg><i>{{data[data.key] | uppercase}}|{{data.location}}|{{data.parent}}</i>`,
      { onOpen: (v: unknown) => opened.push(v), name: 'w1', key: 'name', location: 'L', parent: 'P' },
    );
    el.querySelector('button').click();
    expect(opened).toEqual(['w1']);
    expect(el.querySelector('b').textContent).toBe('无');
    expect(el.querySelector('svg circle')).not.toBeNull();
    expect(el.querySelector('i').textContent).toBe('W1|L|P');
  });

  it('业务数据里的标签和模板语法只当文本，innerHTML 绑定由 Angular 净化', async () => {
    const evil = `<img src=x onerror="alert(1)">{{1+1}}`;
    const el = await render(`<p>{{data.v}}</p><div [innerHTML]="data.v"></div><a [href]="data.url">x</a>`, { v: evil, url: 'javascript:alert(1)' });
    expect(el.querySelector('p').textContent).toBe(evil);
    expect(el.querySelector('p img')).toBeNull();
    expect(el.querySelector('div img').getAttribute('onerror')).toBeNull();
    expect(el.querySelector('a').getAttribute('href')).toBe('unsafe:javascript:alert(1)');
  });
});
