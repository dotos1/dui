import { Injector, NgModule, createNgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MultiWindowModule } from './multi-window.module';
import { MultiWindowService } from './providers/multi-window.service';
import { NGXMW_CONFIG } from './providers/config.provider';
import { MultiWindowRef } from './providers/window.provider';
import { WindowSaveStrategy } from './types/window-save-strategy.enum';

@NgModule({
  imports: [MultiWindowModule],
})
class FeatureModuleWithPlainImport {}

@NgModule({
  imports: [MultiWindowModule.forRoot()],
})
class FeatureModuleWithEmptyForRoot {}

describe('MultiWindowModule & MultiWindowService (W5D-U5 / S20-20)', () => {
  beforeEach(() => {
    localStorage.clear();
    window.name = '';
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    window.name = '';
  });

  it('positive: injects MultiWindowService directly from root without importing MultiWindowModule', () => {
    TestBed.configureTestingModule({});

    let svc: MultiWindowService | undefined;
    expect(() => {
      svc = TestBed.inject(MultiWindowService);
    }).not.toThrow();

    expect(svc).toBeInstanceOf(MultiWindowService);
    expect(TestBed.inject(NGXMW_CONFIG)).toEqual({});
    expect(TestBed.inject(MultiWindowRef)).toBeInstanceOf(MultiWindowRef);

    svc?.clear();
    svc?.ngOnDestroy();
  });

  it('positive: applies custom config when root imports MultiWindowModule.forRoot(config)', () => {
    TestBed.configureTestingModule({
      imports: [
        MultiWindowModule.forRoot({
          keyPrefix: 'custom_mw_',
          heartbeat: 750,
          windowSaveStrategy: WindowSaveStrategy.NONE,
        }),
      ],
    });

    const svc = TestBed.inject(MultiWindowService);
    const createdKey = 'custom_mw_w_' + svc.id;
    expect(localStorage.getItem(createdKey)).not.toBeNull();
    svc.clear();
    svc.ngOnDestroy();
  });

  it('negative: importing MultiWindowModule in multiple feature modules shares the exact single root instance', () => {
    TestBed.configureTestingModule({
      imports: [
        MultiWindowModule.forRoot({
          keyPrefix: 'shared_mw_',
          windowSaveStrategy: WindowSaveStrategy.NONE,
        }),
      ],
    });

    const rootInjector = TestBed.inject(Injector);
    const rootService = TestBed.inject(MultiWindowService);
    const featureRef1 = createNgModule(FeatureModuleWithPlainImport, rootInjector);
    const featureRef2 = createNgModule(FeatureModuleWithEmptyForRoot, rootInjector);

    const featureService1 = featureRef1.injector.get(MultiWindowService);
    const featureService2 = featureRef2.injector.get(MultiWindowService);

    expect(featureService1).toBe(rootService);
    expect(featureService2).toBe(rootService);

    featureRef1.destroy();
    featureRef2.destroy();
    rootService.clear();
    rootService.ngOnDestroy();
  });

  it('negative: ngOnDestroy clears both heartbeat and windowScan intervals and completes streams', () => {
    const clearIntervalSpy = spyOn(globalThis, 'clearInterval').and.callThrough();

    TestBed.configureTestingModule({
      imports: [
        MultiWindowModule.forRoot({
          heartbeat: 500,
          newWindowScan: 5000,
          windowSaveStrategy: WindowSaveStrategy.NONE,
        }),
      ],
    });

    const svc = TestBed.inject(MultiWindowService);
    const heartbeatTimerId: unknown = Reflect.get(svc, 'heartbeatId');
    const windowScanTimerId: unknown = Reflect.get(svc, 'windowScanId');
    expect(heartbeatTimerId).not.toBeNull();
    expect(windowScanTimerId).not.toBeNull();

    let messageCompleted = false;
    let windowsCompleted = false;
    svc.onMessage().subscribe({
      complete: () => {
        messageCompleted = true;
      },
    });
    svc.onWindows().subscribe({
      complete: () => {
        windowsCompleted = true;
      },
    });

    // Destroying TestBed invokes ngOnDestroy on root-provided MultiWindowService
    TestBed.resetTestingModule();

    expect(clearIntervalSpy).toHaveBeenCalledWith(heartbeatTimerId as ReturnType<typeof setInterval>);
    expect(clearIntervalSpy).toHaveBeenCalledWith(windowScanTimerId as ReturnType<typeof setInterval>);
    expect(Reflect.get(svc, 'heartbeatId')).toBeNull();
    expect(Reflect.get(svc, 'windowScanId')).toBeNull();
    expect(messageCompleted).toBe(true);
    expect(windowsCompleted).toBe(true);
  });
});
