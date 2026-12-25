import { ElementRef } from '@angular/core';
import { AppendToBodyDirective } from './append-to-body.directive';

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('AppendToBodyDirective (W5D-U5 / S22-06)', () => {
  let parentEl: HTMLDivElement;
  let targetEl: HTMLDivElement;

  beforeEach(() => {
    parentEl = document.createElement('div');
    targetEl = document.createElement('div');
    parentEl.appendChild(targetEl);
    document.body.appendChild(parentEl);
  });

  afterEach(() => {
    targetEl.remove();
    parentEl.remove();
  });

  it('positive: moves element to body on enable and restores empty or non-empty initial position style on disable', async () => {
    // Case 1: initial position is empty string ''
    const directive = new AppendToBodyDirective(document, new ElementRef<HTMLElement>(targetEl));
    directive.parameters = { isEnabled: true };
    directive.ngOnChanges();
    directive.ngAfterViewInit();
    await flushMicrotasks();

    expect(targetEl.parentElement).toBe(document.body);
    expect(targetEl.style.position).toBe('absolute');

    directive.parameters = { isEnabled: false };
    directive.ngOnChanges();
    expect(targetEl.parentElement).toBe(parentEl);
    expect(targetEl.style.position).toBe('');

    // Case 2: initial position is 'relative'
    targetEl.style.position = 'relative';
    directive.parameters = { isEnabled: true };
    directive.ngOnChanges();
    expect(targetEl.parentElement).toBe(document.body);
    expect(targetEl.style.position).toBe('absolute');

    directive.parameters = { isEnabled: false };
    directive.ngOnChanges();
    expect(targetEl.parentElement).toBe(parentEl);
    expect(targetEl.style.position).toBe('relative');

    directive.ngOnDestroy();
  });

  it('negative: repeated ngOnChanges with { isEnabled: true } does not throw NotFoundError or overwrite initialStylePosition', async () => {
    targetEl.style.position = 'sticky';
    const directive = new AppendToBodyDirective(document, new ElementRef<HTMLElement>(targetEl));
    directive.parameters = { isEnabled: true };
    directive.ngOnChanges();
    directive.ngAfterViewInit();
    await flushMicrotasks();

    expect(targetEl.parentElement).toBe(document.body);
    expect(targetEl.style.position).toBe('absolute');

    // Simulate Angular passing a fresh object literal { isEnabled: true } across multiple CD cycles
    for (let i = 0; i < 4; i++) {
      directive.parameters = { isEnabled: true };
      expect(() => directive.ngOnChanges()).not.toThrow();
      expect(targetEl.parentElement).toBe(document.body);
      expect(targetEl.style.position).toBe('absolute');
    }

    // Disabling afterwards must still restore the original 'sticky' position
    directive.parameters = { isEnabled: false };
    expect(() => directive.ngOnChanges()).not.toThrow();
    expect(targetEl.parentElement).toBe(parentEl);
    expect(targetEl.style.position).toBe('sticky');

    directive.ngOnDestroy();
  });

  it('negative: destroying before microtask runs does not throw or re-append destroyed element to body', async () => {
    const directive = new AppendToBodyDirective(document, new ElementRef<HTMLElement>(targetEl));
    directive.parameters = { isEnabled: true };
    directive.ngOnChanges();
    directive.ngAfterViewInit();

    // Destroy synchronously before queueMicrotask fires
    directive.ngOnDestroy();
    expect(targetEl.parentElement).toBeNull();

    await flushMicrotasks();

    expect(targetEl.parentElement).toBeNull();
    expect(document.body.contains(targetEl)).toBe(false);

    // Subsequent ngOnChanges after destroy must also be ignored safely
    directive.parameters = { isEnabled: true };
    expect(() => directive.ngOnChanges()).not.toThrow();
    expect(document.body.contains(targetEl)).toBe(false);
  });

  it('negative: initial disabled config and detached element do not crash or mutate styles', async () => {
    targetEl.style.position = 'fixed';
    const directive = new AppendToBodyDirective(document, new ElementRef<HTMLElement>(targetEl));
    directive.parameters = { isEnabled: false };
    directive.ngOnChanges();
    directive.ngAfterViewInit();
    await flushMicrotasks();

    expect(targetEl.parentElement).toBe(parentEl);
    expect(targetEl.style.position).toBe('fixed');
    directive.ngOnDestroy();

    // Detached element without a parent
    const orphanEl = document.createElement('div');
    const orphanDirective = new AppendToBodyDirective(document, new ElementRef<HTMLElement>(orphanEl));
    orphanDirective.parameters = '';
    expect(() => orphanDirective.ngOnChanges()).not.toThrow();
    orphanDirective.ngAfterViewInit();
    await flushMicrotasks();
    expect(orphanEl.parentElement).toBe(document.body);
    orphanDirective.ngOnDestroy();
    expect(document.body.contains(orphanEl)).toBe(false);
  });
});
