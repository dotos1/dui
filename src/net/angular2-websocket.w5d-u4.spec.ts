/**
 * @fileoverview Regression tests for $WebSocket reconnect, Subject recovery, and bounded sendQueue (Wave 5D Stage 1 Batch dui-u4, Item T3_ts_dui-S15-13).
 * @zh $WebSocket 重连条件、Subject 重建及有界 sendQueue 回归测试（Wave 5D Stage 1 Batch dui-u4，缺陷 T3_ts_dui-S15-13）。
 */

import { fakeAsync, tick } from '@angular/core/testing';
import { $WebSocket } from './angular2-websocket';

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  static instances: MockWebSocket[] = [];

  public readonly url: string;
  public readonly protocols?: string[];
  public readyState: number = MockWebSocket.CONNECTING;
  public binaryType: BinaryType = 'blob';
  public bufferedAmount = 0;
  public sent: Array<string | ArrayBufferLike | Blob | ArrayBufferView> = [];
  public closeCodes: number[] = [];

  public onopen: ((ev: Event) => void) | null = null;
  public onmessage: ((ev: MessageEvent) => void) | null = null;
  public onclose: ((ev: CloseEvent) => void) | null = null;
  public onerror: ((ev: Event) => void) | null = null;

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = Array.isArray(protocols) ? protocols : protocols ? [protocols] : undefined;
    MockWebSocket.instances.push(this);
  }

  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
    this.sent.push(data);
  }

  close(code = 1000): void {
    this.closeCodes.push(code);
    this.readyState = MockWebSocket.CLOSED;
  }

  triggerOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    if (this.onopen) {
      this.onopen(new Event('open'));
    }
  }

  triggerMessage(data: unknown): void {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data }));
    }
  }

  triggerError(): void {
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
  }

  triggerClose(code: number): void {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      const evt = { code, reason: '', wasClean: code === 1000 } as CloseEvent;
      this.onclose(evt);
    }
  }
}

describe('$WebSocket (Wave 5D dui-u4 / T3_ts_dui-S15-13)', () => {
  let originalWebSocket: typeof WebSocket;

  beforeEach(() => {
    MockWebSocket.instances = [];
    originalWebSocket = globalThis.WebSocket;
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      writable: true,
      value: MockWebSocket,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'WebSocket', {
      configurable: true,
      writable: true,
      value: originalWebSocket,
    });
  });

  it('reconnects on reconnectableStatusCodes (4000) even when reconnectIfNotNormalClose is false, and stops after manual close()', fakeAsync(() => {
    const ws = new $WebSocket('wss://example.com/ws', undefined, {
      initialTimeout: 100,
      maxTimeout: 1000,
      reconnectIfNotNormalClose: false,
    });
    expect(MockWebSocket.instances.length).toBe(1);
    const first = MockWebSocket.instances[0];
    first.triggerOpen();

    // 服务端返回 4000（在 reconnectableStatusCodes 中）应触发重连
    first.triggerClose(4000);
    tick(500);
    expect(MockWebSocket.instances.length).toBe(2);

    // 重连后再次收到 4000，但在定时器触发前调用手动 close()，不应重连
    const second = MockWebSocket.instances[1];
    second.triggerOpen();
    second.triggerClose(4000);
    ws.close(true);
    tick(5000);
    expect(MockWebSocket.instances.length).toBe(2);
  }));

  it('recreates completed dataStream and errorMessages Subjects on reconnect after normal close so messages are never silently dropped', () => {
    const ws = new $WebSocket('wss://example.com/ws');
    const first = MockWebSocket.instances[0];
    first.triggerOpen();

    let completed = false;
    ws.getDataStream().subscribe({
      complete: () => {
        completed = true;
      },
    });

    // 正常关闭（1000）使旧 Subject 进入 complete 态
    first.triggerClose(1000);
    expect(completed).toBe(true);

    // 重新建立连接后应重建新的活跃 Subject，而非继续复用已完成的旧 Subject
    ws.connect(true);
    expect(MockWebSocket.instances.length).toBe(2);
    const second = MockWebSocket.instances[1];

    const received: unknown[] = [];
    const errors: Event[] = [];
    ws.getDataStream().subscribe((msg) => received.push(msg.data));
    ws.getErrorStream().subscribe((err) => errors.push(err));

    second.triggerOpen();
    second.triggerMessage('hello-after-reconnect');
    second.triggerError();

    expect(received).toEqual(['hello-after-reconnect']);
    expect(errors.length).toBe(1);
  });

  it('enforces bounded sendQueue capacity and keeps CONNECTING return value strictly consistent with queueing', async () => {
    const ws = new $WebSocket('wss://example.com/ws', undefined, { maxQueueSize: 2 });
    const sock = MockWebSocket.instances[0];
    expect(sock.readyState).toBe(MockWebSocket.CONNECTING);

    // CONNECTING 态在容量内：返回 true（Promise resolve）且入队
    expect(ws.send4Direct('m1')).toBe(true);
    const p2Result = await ws.send4Promise('m2');
    expect(p2Result).toBeUndefined();

    // 超出容量上限（maxQueueSize = 2）：返回 false（Promise reject / Observable error），且绝不入队
    expect(ws.send4Direct('m3-overflow')).toBe(false);

    let rejectedMsg = '';
    try {
      await ws.send4Promise('m4-overflow');
    } catch (err) {
      rejectedMsg = err instanceof Error ? err.message : String(err);
    }
    expect(rejectedMsg).toBe('Socket connection has been closed');

    let obsError: unknown;
    ws.send4Observable('m5-overflow').subscribe({
      error: (err: unknown) => {
        obsError = err;
      },
    });
    expect(obsError).toBe('Socket connection has been closed');

    // 连接打开后仅发送前两条返回成功的队列消息，绝不发送被拒绝的消息
    sock.triggerOpen();
    expect(sock.sent).toEqual(['m1', 'm2']);

    // OPEN 态直接发送正常返回 true
    expect(ws.send4Direct({ ok: true })).toBe(true);
    expect(sock.sent).toEqual(['m1', 'm2', '{"ok":true}']);

    // 手动 close 后 send4Direct 返回 false，且不自动重连也不入队
    ws.close(true);
    expect(ws.send4Direct('after-manual-close')).toBe(false);
    expect(MockWebSocket.instances.length).toBe(1);
  });
});
