import { ChangeDetectorRef, Component, EnvironmentInjector, Injector, ViewChild, ViewContainerRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ChildrenOutletContexts, Router, RouterOutlet } from '@angular/router';
import { Subject } from 'rxjs';
import { NamedOutletDirective } from './named-outlet.directive';
import { RouteService } from './route.service';

@Component({
  template: `<named-outlet [name]="outletName" (initialized)="onInitialized($event)"></named-outlet>`,
  standalone: false,
})
class NamedOutletHostComponent {
  outletName = 'win-demo';
  initializedEvents: boolean[] = [];

  @ViewChild(NamedOutletDirective)
  directive?: NamedOutletDirective;

  onInitialized(val: boolean): void {
    this.initializedEvents.push(val);
  }
}

describe('RouteService & NamedOutletDirective (W5D-U5 / S22-03)', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createParentContexts(): ChildrenOutletContexts {
    TestBed.configureTestingModule({});
    return new ChildrenOutletContexts(TestBed.inject(EnvironmentInjector));
  }

  it('positive: RouteService.createRouterOutlet creates a named RouterOutlet outside injection context without NG0203', () => {
    const routerStub = {
      events: new Subject<unknown>(),
    } as Partial<Router> as Router;
    const service = new RouteService(routerStub);
    const parentContexts = createParentContexts();
    const fakeVcr = {
      injector: Injector.NULL,
      length: 0,
    } as Partial<ViewContainerRef> as ViewContainerRef;
    const fakeCdr = {
      markForCheck: jasmine.createSpy('markForCheck'),
    } as Partial<ChangeDetectorRef> as ChangeDetectorRef;

    let outlet: RouterOutlet | undefined;
    expect(() => {
      outlet = service.createRouterOutlet(parentContexts, fakeVcr, undefined, 'win-alpha', fakeCdr);
    }).not.toThrow();

    expect(outlet).toBeInstanceOf(RouterOutlet);
    expect(outlet?.name).toBe('win-alpha');
    expect(service.getActiveRouterOutletByName('win-alpha')).toBe(outlet);

    outlet?.ngOnInit();
    expect(parentContexts.getContext('win-alpha')?.outlet).toBe(outlet);

    service.clearRouterOutlet('win-alpha');
    expect(service.getActiveRouterOutletByName('win-alpha')).toBeUndefined();
    expect(parentContexts.getContext('win-alpha')?.outlet).toBeNull();
  });

  it('positive: NamedOutletDirective renders in TestBed, registers named outlet, and destroys outlet exactly once', () => {
    const routerStub = {
      events: new Subject<unknown>(),
    } as Partial<Router> as Router;

    TestBed.configureTestingModule({
      declarations: [NamedOutletDirective, NamedOutletHostComponent],
      providers: [
        ChildrenOutletContexts,
        { provide: Router, useValue: routerStub },
      ],
    });

    const fixture = TestBed.createComponent(NamedOutletHostComponent);
    expect(() => fixture.detectChanges()).not.toThrow();

    const routeService = TestBed.inject(RouteService);
    const parentContexts = TestBed.inject(ChildrenOutletContexts);
    const directive = fixture.componentInstance.directive;

    expect(directive).toBeDefined();
    expect(directive?.outlet).toBeInstanceOf(RouterOutlet);
    expect(directive?.outlet.name).toBe('win-demo');
    expect(fixture.componentInstance.initializedEvents).toEqual([true]);
    expect(routeService.getActiveRouterOutletByName('win-demo')).toBe(directive?.outlet);
    expect(parentContexts.getContext('win-demo')?.outlet).toBe(directive?.outlet);

    const destroySpy = spyOn(directive!.outlet, 'ngOnDestroy').and.callThrough();
    const deactivateSpy = spyOn(directive!.outlet, 'deactivate').and.callThrough();

    fixture.destroy();

    // Must destroy exactly once (no double ngOnDestroy after clearRouterOutlet)
    expect(destroySpy).toHaveBeenCalledTimes(1);
    expect(deactivateSpy).toHaveBeenCalledTimes(1);
    expect(routeService.getActiveRouterOutletByName('win-demo')).toBeUndefined();
    expect(parentContexts.getContext('win-demo')?.outlet).toBeNull();
  });

  it('negative: NamedOutletDirective.ngOnDestroy handles undefined outlet without throwing TypeError', () => {
    const routerStub = {
      events: new Subject<unknown>(),
    } as Partial<Router> as Router;
    const routeService = new RouteService(routerStub);
    const parentContexts = createParentContexts();
    const fakeVcr = { injector: Injector.NULL, length: 0 } as Partial<ViewContainerRef> as ViewContainerRef;
    const fakeCdr = { markForCheck: jasmine.createSpy('markForCheck') } as Partial<ChangeDetectorRef> as ChangeDetectorRef;

    const directive = new NamedOutletDirective(parentContexts, fakeVcr, fakeCdr, routerStub, routeService);
    directive.name = 'win-uninitialized';

    expect(() => directive.ngOnDestroy()).not.toThrow();
  });

  it('negative: recreating an outlet with an existing name cleans up the previous outlet instance', () => {
    const routerStub = {
      events: new Subject<unknown>(),
    } as Partial<Router> as Router;
    const service = new RouteService(routerStub);
    const parentContexts = createParentContexts();
    const fakeVcr = { injector: Injector.NULL, length: 0 } as Partial<ViewContainerRef> as ViewContainerRef;
    const fakeCdr = { markForCheck: jasmine.createSpy('markForCheck') } as Partial<ChangeDetectorRef> as ChangeDetectorRef;

    const first = service.createRouterOutlet(parentContexts, fakeVcr, undefined, 'win-dup', fakeCdr);
    first.ngOnInit();
    const firstDestroySpy = spyOn(first, 'ngOnDestroy').and.callThrough();

    const second = service.createRouterOutlet(parentContexts, fakeVcr, undefined, 'win-dup', fakeCdr);
    second.ngOnInit();

    expect(firstDestroySpy).toHaveBeenCalledTimes(1);
    expect(service.getActiveRouterOutletByName('win-dup')).toBe(second);

    service.clearRouterOutlet('win-dup');
    expect(() => service.clearRouterOutlet('')).not.toThrow();
  });

  it('negative: destroying an older NamedOutletDirective after a newer same-name directive mounts preserves the active outlet and avoids double destroy', () => {
    const routerStub = {
      events: new Subject<unknown>(),
    } as Partial<Router> as Router;
    const routeService = new RouteService(routerStub);
    const parentContexts = createParentContexts();
    const fakeVcr1 = { injector: Injector.NULL, length: 0 } as Partial<ViewContainerRef> as ViewContainerRef;
    const fakeCdr1 = { markForCheck: jasmine.createSpy('markForCheck1') } as Partial<ChangeDetectorRef> as ChangeDetectorRef;
    const fakeVcr2 = { injector: Injector.NULL, length: 0 } as Partial<ViewContainerRef> as ViewContainerRef;
    const fakeCdr2 = { markForCheck: jasmine.createSpy('markForCheck2') } as Partial<ChangeDetectorRef> as ChangeDetectorRef;

    const oldDirective = new NamedOutletDirective(parentContexts, fakeVcr1, fakeCdr1, routerStub, routeService);
    oldDirective.name = 'win-replace';
    oldDirective.ngOnInit();
    const oldOutlet = oldDirective.outlet;
    const oldDestroySpy = spyOn(oldOutlet, 'ngOnDestroy').and.callThrough();

    // New directive with the same name mounts before old directive destroys
    const newDirective = new NamedOutletDirective(parentContexts, fakeVcr2, fakeCdr2, routerStub, routeService);
    newDirective.name = 'win-replace';
    newDirective.ngOnInit();
    const newOutlet = newDirective.outlet;
    const newDestroySpy = spyOn(newOutlet, 'ngOnDestroy').and.callThrough();

    // createRouterOutlet already destroyed the superseded old outlet once
    expect(oldDestroySpy).toHaveBeenCalledTimes(1);
    expect(routeService.getActiveRouterOutletByName('win-replace')).toBe(newOutlet);
    expect(parentContexts.getContext('win-replace')?.outlet).toBe(newOutlet);

    // Destroying the old directive must NOT clear the active new outlet or destroy oldOutlet a second time
    oldDirective.ngOnDestroy();
    expect(oldDestroySpy).toHaveBeenCalledTimes(1);
    expect(newDestroySpy).not.toHaveBeenCalled();
    expect(routeService.getActiveRouterOutletByName('win-replace')).toBe(newOutlet);
    expect(parentContexts.getContext('win-replace')?.outlet).toBe(newOutlet);

    // Destroying the active new directive cleans it up once
    newDirective.ngOnDestroy();
    expect(newDestroySpy).toHaveBeenCalledTimes(1);
    expect(routeService.getActiveRouterOutletByName('win-replace')).toBeUndefined();
    expect(parentContexts.getContext('win-replace')?.outlet).toBeNull();
  });
});
