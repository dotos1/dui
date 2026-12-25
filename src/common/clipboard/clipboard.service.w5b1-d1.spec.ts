/**
 * @fileoverview Regression tests for ClipboardService failure handling and copy listener cleanup (T3_ts_dui-S01-11).
 * @zh ClipboardService 复制失败处理与 copy 监听器清理回归测试（T3_ts_dui-S01-11）。
 */

import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ClipboardService } from './clipboard.service';
import { LogService } from '@dotos1/dui/core/services';
import { ToastrService } from '@dotos1/dui/common/toastr';

describe('ClipboardService (T3_ts_dui-S01-11)', () => {
  let doc: Document;
  let logService: { error: jasmine.Spy };
  let notificationService: { success: jasmine.Spy };
  let service: ClipboardService;

  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('clipboard-test');
    logService = { error: jasmine.createSpy('error') };
    notificationService = { success: jasmine.createSpy('success') };

    TestBed.configureTestingModule({
      providers: [
        ClipboardService,
        { provide: DOCUMENT, useValue: doc },
        { provide: LogService, useValue: logService },
        { provide: ToastrService, useValue: notificationService },
      ],
    });
    service = TestBed.inject(ClipboardService);
  });

  it('copyToClipboard returns false and does NOT show success toast when execCommand returns false', () => {
    const execMock = jasmine.createSpy('execCommand').and.returnValue(false);
    Object.defineProperty(doc, 'execCommand', { value: execMock, configurable: true });

    const input = document.createElement('input');
    input.value = 'secret-token';
    const result = service.copyToClipboard(input, 'Copied!');

    expect(result).toBe(false);
    expect(execMock).toHaveBeenCalledWith('copy');
    expect(notificationService.success).not.toHaveBeenCalled();
  });

  it('copyToClipboard returns true and shows toast when execCommand succeeds', () => {
    const execMock = jasmine.createSpy('execCommand').and.returnValue(true);
    Object.defineProperty(doc, 'execCommand', { value: execMock, configurable: true });

    const input = document.createElement('input');
    input.value = 'hello world';
    const result = service.copyToClipboard(input, 'Copied!');

    expect(result).toBe(true);
    expect(notificationService.success).toHaveBeenCalledWith('Copied!');
  });

  it('copyContentToClipboard cleans up copy listener in finally when execCommand returns false without firing copy event', () => {
    const execMock = jasmine.createSpy('execCommand').and.returnValue(false);
    Object.defineProperty(doc, 'execCommand', { value: execMock, configurable: true });
    const globalAddSpy = spyOn(document, 'addEventListener').and.callThrough();
    const docAddSpy = spyOn(doc, 'addEventListener').and.callThrough();
    const docRemoveSpy = spyOn(doc, 'removeEventListener').and.callThrough();

    const result = service.copyContentToClipboard('stale-data', 'Copied!');

    expect(result).toBe(false);
    expect(notificationService.success).not.toHaveBeenCalled();
    // Uses injected document, never global document
    expect(globalAddSpy).not.toHaveBeenCalledWith('copy', jasmine.anything(), jasmine.anything());
    expect(docAddSpy).toHaveBeenCalledWith('copy', jasmine.any(Function), { once: true });
    expect(docRemoveSpy).toHaveBeenCalledWith('copy', jasmine.any(Function));

    // Verify a subsequent manual copy event on injected document is NOT hijacked
    const setDataMock = jasmine.createSpy('setData');
    const manualEvent = new Event('copy', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(manualEvent, 'clipboardData', {
      value: { setData: setDataMock },
      configurable: true,
    });
    doc.dispatchEvent(manualEvent);

    expect(setDataMock).not.toHaveBeenCalled();
    expect(manualEvent.defaultPrevented).toBe(false);
  });

  it('copyContentToClipboard copies string and object content on success and notifies', () => {
    let copiedPayload = '';
    const execMock = jasmine.createSpy('execCommand').and.callFake(() => {
      const ev = new Event('copy', { cancelable: true }) as ClipboardEvent;
      Object.defineProperty(ev, 'clipboardData', {
        value: {
          setData: (_type: string, value: string) => {
            copiedPayload = value;
          },
        },
        configurable: true,
      });
      doc.dispatchEvent(ev);
      return true;
    });
    Object.defineProperty(doc, 'execCommand', { value: execMock, configurable: true });

    const obj = { a: 1, b: 'ok' };
    const result = service.copyContentToClipboard(obj, 'Done');

    expect(result).toBe(true);
    expect(copiedPayload).toBe(JSON.stringify(obj));
    expect(service.get()).toBe(obj);
    expect(notificationService.success).toHaveBeenCalledWith('Done');
  });
});
