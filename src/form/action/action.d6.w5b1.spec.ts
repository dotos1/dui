/**
 * @fileoverview Regression tests for Batch D6 Items 6, 7, 8 (T3_ts_dui-S12-01, S12-02, S12-03): FormAction concurrency isolation, Load error/loading safety, and Submit server-invalid handling.
 * @zh Batch D6 第 6、7、8 项回归测试：验证 FormAction 单例并发隔离、Load 假成功与加载计数释放、Submit 服务端字段校验与异常释放。
 */

import { HttpClient, HttpEvent, HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import { EMPTY, Observable, of, Subject, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { LoadingService } from '@dotos1/dui/common/loading';
import { FormAction } from './action.service';
import { Load } from './load.service';
import { Submit } from './submit.service';

interface MockForm {
  url: string;
  baseParams?: Record<string, unknown>;
  reader?: unknown;
  setValuesCalls: unknown[];
  clearInvalidCount: number;
  markInvalidCalls: unknown[];
  afterActionCalls: Array<{ action: FormAction; result: unknown; success: boolean }>;
  getValuesImpl: () => unknown;
  getValues: () => unknown;
  setValues: (v: unknown) => void;
  updateField: (f: unknown) => void;
  clearInvalid: () => void;
  markInvalid: (e: unknown) => void;
  afterAction: (action: FormAction, result: unknown, success: boolean) => void;
}

function createMockForm(url: string, values: Record<string, unknown> = {}): MockForm {
  const form: MockForm = {
    url,
    setValuesCalls: [],
    clearInvalidCount: 0,
    markInvalidCalls: [],
    afterActionCalls: [],
    getValuesImpl: () => values,
    getValues: () => form.getValuesImpl(),
    setValues: (v: unknown) => {
      form.setValuesCalls.push(v);
    },
    updateField: () => undefined,
    clearInvalid: () => {
      form.clearInvalidCount++;
    },
    markInvalid: (e: unknown) => {
      form.markInvalidCalls.push(e);
    },
    afterAction: (action: FormAction, result: unknown, success: boolean) => {
      form.afterActionCalls.push({ action, result, success });
    },
  };
  return form;
}

function createStubHttpClient(
  responder: (req: HttpRequest<unknown>) => Observable<unknown>,
): HttpClient {
  const handler: HttpHandler = {
    handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
      return responder(req).pipe(map((body) => new HttpResponse({ status: 200, body })));
    },
  };
  return new HttpClient(handler);
}

function createMockLoadingService(): { service: LoadingService; registerCount: () => number; resolveCount: () => number } {
  let registered = 0;
  let resolved = 0;
  const service = {
    register: () => {
      registered++;
    },
    resolve: () => {
      resolved++;
    },
  } as LoadingService;
  return {
    service,
    registerCount: () => registered,
    resolveCount: () => resolved,
  };
}

async function expectRejection(promise: Promise<unknown>): Promise<unknown> {
  let caught = false;
  let reason: unknown;
  try {
    await promise;
  } catch (err) {
    caught = true;
    reason = err;
  }
  expect(caught).toBe(true);
  return reason;
}

describe('FormAction singleton concurrency isolation (D6 T3_ts_dui-S12-01)', () => {
  it('negative/race: concurrent Load requests through a singleton Load service do not cross-contaminate forms or callbacks', async () => {
    const subjA = new Subject<unknown>();
    const subjB = new Subject<unknown>();
    const http = createStubHttpClient((req) => (req.url === '/api/a' ? subjA.asObservable() : subjB.asObservable()));
    const loading = createMockLoadingService();

    const singletonLoad = new Load(http, loading.service);
    const formA = createMockForm('/api/a');
    const formB = createMockForm('/api/b');

    const actionA = singletonLoad.init(formA, { tag: 'A' }) as Load;
    const actionB = singletonLoad.init(formB, { tag: 'B' }) as Load;

    expect(actionA).not.toBe(actionB);
    expect(actionA).not.toBe(singletonLoad);
    expect(singletonLoad.form).toBeUndefined();

    const pA = actionA.run();
    const pB = actionB.run();

    // Respond to A after B has already started
    subjA.next({ success: true, data: { owner: 'A' } });
    subjA.complete();
    subjB.next({ success: true, data: { owner: 'B' } });
    subjB.complete();

    await Promise.all([pA, pB]);

    expect(formA.setValuesCalls).toEqual([{ owner: 'A' }]);
    expect(formB.setValuesCalls).toEqual([{ owner: 'B' }]);
    expect(formA.afterActionCalls).toEqual([{ action: actionA, result: { success: true, data: { owner: 'A' } }, success: true }]);
    expect(formB.afterActionCalls).toEqual([{ action: actionB, result: { success: true, data: { owner: 'B' } }, success: true }]);
    expect(loading.registerCount()).toBe(2);
    expect(loading.resolveCount()).toBe(2);
  });

  it('negative/race: concurrent Submit requests through a singleton Submit service stay isolated per form', async () => {
    const subjA = new Subject<unknown>();
    const subjB = new Subject<unknown>();
    const http = createStubHttpClient((req) => (req.url === '/submit/a' ? subjA.asObservable() : subjB.asObservable()));
    const loading = createMockLoadingService();

    const singletonSubmit = new Submit(http, loading.service);
    const formA = createMockForm('/submit/a', { name: 'A' });
    const formB = createMockForm('/submit/b', { name: 'B' });

    const actA = singletonSubmit.init(formA, { tag: 'A' }) as Submit;
    const actB = singletonSubmit.init(formB, { tag: 'B' }) as Submit;
    const pA = actA.run();
    const pB = actB.run();

    subjB.next({ success: true, saved: 'B' });
    subjB.complete();
    subjA.next({ success: false, errors: { name: 'invalid-A' } });
    subjA.complete();

    const resB = await pB;
    const errA = await expectRejection(pA);

    expect(resB).toEqual({ success: true, saved: 'B' });
    expect(errA).toEqual({ success: false, errors: { name: 'invalid-A' } });
    expect(formB.afterActionCalls).toEqual([{ action: actB, result: { success: true, saved: 'B' }, success: true }]);
    expect(formA.markInvalidCalls).toEqual([{ name: 'invalid-A' }]);
    expect(actA.failureType).toBe(FormAction.SERVER_INVALID);
    expect(loading.registerCount()).toBe(2);
    expect(loading.resolveCount()).toBe(2);
  });
});

describe('Load.run() failure & loading safety (D6 T3_ts_dui-S12-02)', () => {
  it('positive: resolves Promise, sets form values, and releases loading once on valid data response', async () => {
    const http = createStubHttpClient(() => of({ success: true, data: { title: 'ok' } }));
    const loading = createMockLoadingService();
    const form = createMockForm('/api/load');

    const action = new Load(http, loading.service).init(form, {}) as Load;
    const res = await action.run();

    expect(res).toEqual({ success: true, data: { title: 'ok' } });
    expect(form.setValuesCalls).toEqual([{ title: 'ok' }]);
    expect(form.clearInvalidCount).toBe(1);
    expect(form.afterActionCalls).toEqual([{ action, result: res, success: true }]);
    expect(loading.registerCount()).toBe(1);
    expect(loading.resolveCount()).toBe(1);
  });

  it('negative: rejects Promise with LOAD_FAILURE instead of false-positive resolve when data is missing', async () => {
    const http = createStubHttpClient(() => of({ success: true }));
    const loading = createMockLoadingService();
    const form = createMockForm('/api/load');

    const action = new Load(http, loading.service).init(form, {}) as Load;
    const reason = await expectRejection(action.run());

    expect(reason).toEqual({ success: true });
    expect(action.failureType).toBe(FormAction.LOAD_FAILURE);
    expect(form.setValuesCalls).toEqual([]);
    expect(form.afterActionCalls).toEqual([{ action, result: { success: true }, success: false }]);
    expect(loading.registerCount()).toBe(1);
    expect(loading.resolveCount()).toBe(1);
  });

  it('negative: handles null/204 empty response body without hanging Promise or leaking loadingService', async () => {
    const http = createStubHttpClient(() => of(null));
    const loading = createMockLoadingService();
    const form = createMockForm('/api/load');

    const action = new Load(http, loading.service).init(form, {}) as Load;
    const reason = await expectRejection(action.run());

    expect(reason).toBeNull();
    expect(action.failureType).toBe(FormAction.CONNECT_FAILURE);
    expect(loading.registerCount()).toBe(1);
    expect(loading.resolveCount()).toBe(1);
  });

  it('negative: releases loadingService and rejects on synchronous throw or empty observable completion', async () => {
    const httpEmpty = createStubHttpClient(() => EMPTY);
    const l1 = createMockLoadingService();
    const form1 = createMockForm('/api/empty');
    const act1 = new Load(httpEmpty, l1.service).init(form1, {}) as Load;
    const err1 = await expectRejection(act1.run());
    expect((err1 as Error).message).toBe('Empty load response');
    expect(l1.registerCount()).toBe(1);
    expect(l1.resolveCount()).toBe(1);

    const httpThrow = createStubHttpClient(() => {
      throw new Error('sync http failure');
    });
    const l2 = createMockLoadingService();
    const form2 = createMockForm('/api/throw');
    const act2 = new Load(httpThrow, l2.service).init(form2, {}) as Load;
    const err2 = await expectRejection(act2.run());
    expect((err2 as Error).message).toBe('sync http failure');
    expect(l2.registerCount()).toBe(1);
    expect(l2.resolveCount()).toBe(1);
  });
});

describe('Submit.run() server validation & loading safety (D6 T3_ts_dui-S12-03)', () => {
  it('positive: resolves Promise and calls afterAction(..., true) when server returns success: true', async () => {
    const http = createStubHttpClient(() => of({ success: true, id: 101 }));
    const loading = createMockLoadingService();
    const form = createMockForm('/api/submit', { field: 'v' });

    const action = new Submit(http, loading.service).init(form, {}) as Submit;
    const res = await action.run();

    expect(res).toEqual({ success: true, id: 101 });
    expect(form.markInvalidCalls).toEqual([]);
    expect(form.afterActionCalls).toEqual([{ action, result: res, success: true }]);
    expect(loading.registerCount()).toBe(1);
    expect(loading.resolveCount()).toBe(1);
  });

  it('negative: routes HTTP 200 { success: false, errors } to markInvalid + SERVER_INVALID and rejects', async () => {
    const payload = { success: false, errors: { email: 'Invalid email format' } };
    const http = createStubHttpClient(() => of(payload));
    const loading = createMockLoadingService();
    const form = createMockForm('/api/submit', { email: 'bad' });

    const action = new Submit(http, loading.service).init(form, {}) as Submit;
    const reason = await expectRejection(action.run());

    expect(reason).toEqual(payload);
    expect(form.markInvalidCalls).toEqual([{ email: 'Invalid email format' }]);
    expect(action.failureType).toBe(FormAction.SERVER_INVALID);
    expect(form.afterActionCalls).toEqual([{ action, result: payload, success: false }]);
    expect(loading.registerCount()).toBe(1);
    expect(loading.resolveCount()).toBe(1);
  });

  it('negative: handles null response, transport error, and sync getValues() throw without leaking loadingService', async () => {
    // null response
    const lNull = createMockLoadingService();
    const formNull = createMockForm('/api/submit');
    const actNull = new Submit(createStubHttpClient(() => of(null)), lNull.service).init(formNull, {}) as Submit;
    const errNull = await expectRejection(actNull.run());
    expect(errNull).toBeNull();
    expect(actNull.failureType).toBe(FormAction.CONNECT_FAILURE);
    expect(lNull.registerCount()).toBe(1);
    expect(lNull.resolveCount()).toBe(1);

    // sync getValues throw
    const lSync = createMockLoadingService();
    const formSync = createMockForm('/api/submit');
    formSync.getValuesImpl = () => {
      throw new Error('getValues failed');
    };
    const actSync = new Submit(createStubHttpClient(() => of(null)), lSync.service).init(formSync, {}) as Submit;
    const errSync = await expectRejection(actSync.run());
    expect((errSync as Error).message).toBe('getValues failed');
    expect(lSync.registerCount()).toBe(1);
    expect(lSync.resolveCount()).toBe(1);

    // HTTP transport error
    const lErr = createMockLoadingService();
    const formErr = createMockForm('/api/submit');
    const actErr = new Submit(
      createStubHttpClient(() => throwError(() => new Error('network down'))),
      lErr.service,
    ).init(formErr, {}) as Submit;
    const errNet = await expectRejection(actErr.run());
    expect((errNet as Error).message).toBe('network down');
    expect(actErr.failureType).toBe(FormAction.CONNECT_FAILURE);
    expect(lErr.registerCount()).toBe(1);
    expect(lErr.resolveCount()).toBe(1);
  });
});
