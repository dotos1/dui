/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S13-08: MatDatetimepickerClock OnDestroy and touchcancel global listener cleanup.
 * @zh Wave 5D dui-u3 S13-08 回归测试：验证 `MatDatetimepickerClock` 在 `ngOnDestroy` 与 `touchcancel` 时清理全部全局 document 监听器且不再拦截页面事件。
 */

import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DateAdapter, MAT_DATE_LOCALE, NativeDateAdapter } from '@angular/material/core';
import { NativeDatetimeAdapter } from '@dotos1/dui/form/date/adapter';
import { MatDatetimepickerClock } from './clock';

function createClock(): {
  clock: MatDatetimepickerClock<Date>;
  host: HTMLDivElement;
} {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: MAT_DATE_LOCALE, useValue: 'en-US' },
      { provide: DateAdapter, useClass: NativeDateAdapter },
    ],
  });
  const delegate = TestBed.inject(DateAdapter) as DateAdapter<Date>;

  const host = document.createElement('div');
  Object.defineProperty(host, 'offsetWidth', { value: 200, configurable: true });
  Object.defineProperty(host, 'offsetHeight', { value: 200, configurable: true });
  host.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 200,
      width: 200,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;

  const adapter = new NativeDatetimeAdapter('en-US', delegate);
  const clock = new MatDatetimepickerClock<Date>(new ElementRef(host), adapter);
  clock.activeDate = new Date(2026, 5, 10, 10, 15);
  clock.ngAfterContentInit();
  return { clock, host };
}

function createMouseEventAt(type: string, x: number, y: number): MouseEvent {
  const event = new MouseEvent(type, { cancelable: true, bubbles: true });
  Object.defineProperty(event, 'pageX', { value: x, configurable: true });
  Object.defineProperty(event, 'pageY', { value: y, configurable: true });
  return event;
}

describe('MatDatetimepickerClock document listener lifecycle (W5D dui-u3 S13-08)', () => {
  it('positive: 正常按下-拖动-松开流程在拖动中响应 mousemove，松开后解绑并触发 selectedChange', () => {
    const { clock } = createClock();
    const selectedEvents: Date[] = [];
    const sub = clock.selectedChange.subscribe((d: Date) => selectedEvents.push(d));

    clock._handleMousedown(createMouseEventAt('mousedown', 100, 20));

    const moveEvent = createMouseEventAt('mousemove', 180, 100);
    document.dispatchEvent(moveEvent);
    expect(moveEvent.defaultPrevented).toBe(true);

    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    expect(selectedEvents.length).toBe(1);

    // 松开后不应再拦截后续 mousemove
    const afterUpMove = createMouseEventAt('mousemove', 50, 100);
    document.dispatchEvent(afterUpMove);
    expect(afterUpMove.defaultPrevented).toBe(false);

    sub.unsubscribe();
    clock.ngOnDestroy();
  });

  it('negative: 拖动中途组件销毁（ngOnDestroy）立即解绑全部 document 监听器，后续移动不再 preventDefault 或回写事件', () => {
    const { clock } = createClock();
    const selectedEvents: Date[] = [];
    const activeEvents: Date[] = [];
    const sub1 = clock.selectedChange.subscribe((d: Date) => selectedEvents.push(d));
    const sub2 = clock.activeDateChange.subscribe((d: Date) => activeEvents.push(d));

    clock._handleMousedown(createMouseEventAt('mousedown', 100, 20));
    const countBeforeDestroy = activeEvents.length;

    // 模拟按 Escape / 路由切换导致组件在 mouseup 前销毁
    clock.ngOnDestroy();

    const leakedMove = createMouseEventAt('mousemove', 180, 100);
    document.dispatchEvent(leakedMove);
    expect(leakedMove.defaultPrevented).toBe(false);
    expect(activeEvents.length).toBe(countBeforeDestroy);

    // 随后发生全局 mouseup 也不应向已销毁组件触发 selectedChange
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    expect(selectedEvents.length).toBe(0);

    sub1.unsubscribe();
    sub2.unsubscribe();
  });

  it('negative: 触发 touchcancel 时立即解绑全部 document 监听器防止触摸中断泄漏', () => {
    const { clock } = createClock();
    clock._handleMousedown(createMouseEventAt('mousedown', 100, 20));

    document.dispatchEvent(new Event('touchcancel', { bubbles: true }));

    const afterCancelMove = createMouseEventAt('mousemove', 180, 100);
    document.dispatchEvent(afterCancelMove);
    expect(afterCancelMove.defaultPrevented).toBe(false);

    clock.ngOnDestroy();
  });

  it('negative: touches 为空数组且缺少 pageX 的异常事件不会导致 setTime 抛出 TypeError', () => {
    const { clock } = createClock();
    const emptyTouchEvent = { touches: [] };

    expect(() => clock._handleMousedown(emptyTouchEvent)).not.toThrow();
    clock.ngOnDestroy();
  });
});
