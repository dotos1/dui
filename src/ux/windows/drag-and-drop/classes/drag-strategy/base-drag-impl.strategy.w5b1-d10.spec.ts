import { DraggableDirective } from '../../directives/draggable.directive';
import { DragInfo } from '../../interfaces';
import { DragStrategyByAxisProperties } from './by-axis-properties-drag.strategy';
import { ɵDragStrategyByAxisPropertiesImpl } from './by-axis-properties-drag-impl.strategy';
import { DragStrategyByTranslate3d } from './by-translate3d-drag.strategy';
import { ɵDragStrategyByTranslate3dImpl } from './by-translate3d-drag-impl.strategy';

function makePointerEvent(clientX: number, clientY: number): PointerEvent {
  return { clientX, clientY } as PointerEvent;
}

function makeMovableElement(left: number, top: number): HTMLElement {
  const el = document.createElement('div');
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      right: left + 200,
      bottom: top + 100,
      width: 200,
      height: 100,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  return el;
}

function setWindowScroll(x: number, y: number): void {
  Object.defineProperty(window, 'scrollX', { value: x, configurable: true, writable: true });
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });
}

describe('ɵBaseDragStrategyImpl (W5B1-D10 / T3_ts_dui-S21-01)', () => {
  let originalScrollX: number;
  let originalScrollY: number;

  beforeEach(() => {
    originalScrollX = window.scrollX;
    originalScrollY = window.scrollY;
  });

  afterEach(() => {
    setWindowScroll(originalScrollX, originalScrollY);
  });

  it('negative: scrolled page (scrollX/scrollY > 0) does not jump element on drag with ByAxisProperties', () => {
    setWindowScroll(320, 850);
    const el = makeMovableElement(100, 150);
    const directive = {
      movableElement: el,
      config: {
        isAllowMoveElement: true,
        shiftX: undefined,
        shiftY: undefined,
        strategy: new DragStrategyByAxisProperties(),
      },
    } as DraggableDirective;

    const strategy = new ɵDragStrategyByAxisPropertiesImpl(directive);
    const dragInfo = {
      originalEvent: makePointerEvent(120, 175),
      movableElement: el,
    } as DragInfo;

    strategy.registerMouseDown(dragInfo);
    // Move pointer by (+30, +40)
    strategy.updateElementPosition(makePointerEvent(150, 215));

    expect(el.style.getPropertyValue('left')).toBe('130px');
    expect(el.style.getPropertyValue('top')).toBe('190px');
  });

  it('negative: scrolled page (scrollX/scrollY > 0) does not jump element on drag with ByTranslate3d', () => {
    setWindowScroll(250, 600);
    const el = makeMovableElement(80, 90);
    const originalMatrix = Reflect.get(globalThis, 'WebKitCSSMatrix');
    Reflect.set(
      globalThis,
      'WebKitCSSMatrix',
      class FakeMatrix {
        m41 = 10;
        m42 = 20;
      },
    );

    try {
      const directive = {
        movableElement: el,
        config: {
          isAllowMoveElement: true,
          shiftX: undefined,
          shiftY: undefined,
          strategy: new DragStrategyByTranslate3d(),
        },
      } as DraggableDirective;

      const strategy = new ɵDragStrategyByTranslate3dImpl(directive);
      strategy.registerMouseDown({
        originalEvent: makePointerEvent(100, 110),
        movableElement: el,
      } as DragInfo);

      // Move pointer by (+15, +25) -> translate should move from (10, 20) to (25, 45)
      strategy.updateElementPosition(makePointerEvent(115, 135));
      expect(el.style.transform).toBe('translate3d(25px, 45px, 0px)');
    } finally {
      Reflect.set(globalThis, 'WebKitCSSMatrix', originalMatrix);
    }
  });

  it('positive: unscrolled drag and explicit shiftX/shiftY configuration behave accurately', () => {
    setWindowScroll(0, 0);
    const el = makeMovableElement(50, 60);
    const directive = {
      movableElement: el,
      config: {
        isAllowMoveElement: true,
        shiftX: 12,
        shiftY: 18,
        strategy: new DragStrategyByAxisProperties(),
      },
    } as DraggableDirective;

    const strategy = new ɵDragStrategyByAxisPropertiesImpl(directive);
    strategy.registerMouseDown({
      originalEvent: makePointerEvent(70, 90),
      movableElement: el,
    } as DragInfo);
    strategy.updateElementPosition(makePointerEvent(112, 118));

    expect(el.style.getPropertyValue('left')).toBe('100px');
    expect(el.style.getPropertyValue('top')).toBe('100px');
  });
});
