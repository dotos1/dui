import { Location } from '@angular/common';
import { MultiWindowService } from './multi-window.service';
import { WStorageService } from './storage.service';
import { MultiWindowRef } from './window.provider';
import { MultiWindowConfig } from '../types/multi-window.config';
import { Message, MessageType } from '../types/message.type';
import { AppWindow } from '../types/window.type';
import { WindowSaveStrategy } from '../types/window-save-strategy.enum';

function createService(
  storageService: WStorageService,
  customConfig: Partial<MultiWindowConfig> = {},
): MultiWindowService {
  const location = {
    path: () => '',
  } as Location;
  const windowRef = {
    nativeWindow: { name: '' } as Window,
  } as MultiWindowRef;
  const config: MultiWindowConfig = {
    keyPrefix: 'dotos_',
    heartbeat: 500,
    newWindowScan: 5000,
    windowTimeout: 5000,
    messageTimeout: 5000,
    windowSaveStrategy: WindowSaveStrategy.NONE,
    ...customConfig,
  };
  const svc = new MultiWindowService(config, location, storageService, windowRef);
  svc.stop();
  return svc;
}

describe('MultiWindowService (W5B1-D10 / T3_ts_dui-S20-18 & T3_ts_dui-S20-19)', () => {
  let storageService: WStorageService;

  beforeEach(() => {
    window.localStorage.clear();
    window.name = '';
    storageService = new WStorageService();
  });

  afterEach(() => {
    window.localStorage.clear();
    window.name = '';
  });

  it('S20-18 negative: scanForWindows filters out null/corrupted window keys without crashing', () => {
    window.localStorage.setItem('dotos_w_corrupt', '{invalid-json');
    window.localStorage.setItem(
      'dotos_w_alive1',
      JSON.stringify({ id: 'alive1', name: 'Alive Window', heartbeat: Date.now() }),
    );

    let svc: MultiWindowService | undefined;
    expect(() => {
      svc = createService(storageService);
    }).not.toThrow();

    const known = svc?.getKnownWindows() ?? [];
    expect(known.some((w) => w.id === 'alive1')).toBe(true);
    expect(known.every((w) => w !== null && typeof w.id === 'string')).toBe(true);
    svc?.clear();
  });

  it('S20-18 negative + positive: an expired peer is unregistered once, but its last message is still delivered exactly once', () => {
    const svc = createService(storageService, { windowTimeout: 2000 });
    const received: Message[] = [];
    svc.onMessage().subscribe((msg) => received.push(msg));

    const now = Date.now();
    const expiredPeer: AppWindow = {
      id: 'expired1',
      name: 'Expired Peer',
      heartbeat: now - 10_000,
      messages: [
        {
          messageId: 'stale-msg-1',
          recipientId: svc.id,
          senderId: 'expired1',
          sendTime: now - 10_000,
          type: MessageType.MESSAGE,
          event: 'staleEvent',
          data: { stale: true },
          payload: true,
        },
        {
          messageId: 'stale-msg-2',
          recipientId: 'someone-else',
          senderId: 'expired1',
          sendTime: now - 10_000,
          type: MessageType.MESSAGE,
          event: 'staleEvent',
          data: {},
          payload: true,
        },
      ],
    };
    const activePeer: AppWindow = {
      id: 'active1',
      name: 'Active Peer',
      heartbeat: now,
      messages: [
        {
          messageId: 'fresh-msg-1',
          recipientId: svc.id,
          senderId: 'active1',
          sendTime: now,
          type: MessageType.MESSAGE,
          event: 'freshEvent',
          data: { ok: true },
        },
      ],
    };
    storageService.setLocalObject('dotos_payload_stale-msg-1', { rows: 3 });
    storageService.setLocalObject('dotos_payload_stale-msg-2', { rows: 4 });
    storageService.setLocalObject('dotos_w_expired1', expiredPeer);
    storageService.setLocalObject('dotos_w_active1', activePeer);

    // Trigger scan + heartbeat via private callbacks on the instance
    Reflect.apply(Reflect.get(svc, 'scanForWindows') as () => void, svc, []);
    Reflect.apply(Reflect.get(svc, 'heartbeat') as () => void, svc, []);

    expect(window.localStorage.getItem('dotos_w_expired1')).toBeNull();
    // 子窗口「保存并关闭」时本页可能在后台被浏览器降频，醒来才读到它最后一条刷新消息，不能丢
    expect(received.map((m) => m.messageId).sort()).toEqual(['fresh-msg-1', 'stale-msg-1']);
    expect(received.find((m) => m.messageId === 'stale-msg-1')?.payload).toEqual({ rows: 3 });
    expect(window.localStorage.getItem('dotos_payload_stale-msg-1')).toBeNull();
    expect(window.localStorage.getItem('dotos_payload_stale-msg-2')).toBeNull();

    Reflect.apply(Reflect.get(svc, 'heartbeat') as () => void, svc, []);
    expect(received.length).toBe(2);
    svc.clear();
  });

  it('S20-19 negative: timed-out outbox messages remove their orphan dotos_payload_* key from localStorage', () => {
    const svc = createService(storageService, { messageTimeout: 1000 });
    let capturedMsgId = '';
    let capturedError: unknown = null;

    svc.sendMessage('peer-offline', 'bigData', { meta: 1 }, { huge: 'payload-data' }).subscribe({
      next: (id) => {
        capturedMsgId = id;
      },
      error: (err: unknown) => {
        capturedError = err;
      },
    });

    const heartbeatFn = Reflect.get(svc, 'heartbeat') as () => void;
    // First heartbeat writes payload to localStorage
    Reflect.apply(heartbeatFn, svc, []);
    expect(capturedMsgId).not.toBe('');
    const payloadKey = 'dotos_payload_' + capturedMsgId;
    expect(window.localStorage.getItem(payloadKey)).not.toBeNull();

    // Advance sendTime beyond messageTimeout and run heartbeat
    const outbox = Reflect.get(svc, 'outboxCache') as Record<string, Message>;
    outbox[capturedMsgId].sendTime = Date.now() - 5000;
    Reflect.apply(heartbeatFn, svc, []);

    expect(capturedError).toBe('Timeout');
    expect(window.localStorage.getItem(payloadKey)).toBeNull();
    svc.clear();
  });

  it('S20-19 negative: parent-* and child-* keys are cleaned up on clear() and peer window timeout', () => {
    const svc = createService(storageService, { windowTimeout: 1000 });
    const win1 = svc.newWindow();
    const win2 = svc.newWindow();

    expect(storageService.getLocalObject<string[]>('parent-' + svc.id)).toEqual([
      win1.windowId,
      win2.windowId,
    ]);
    expect(storageService.getLocalObject<string>('child-' + win1.windowId)).toBe(svc.id);
    expect(storageService.getLocalObject<string>('child-' + win2.windowId)).toBe(svc.id);

    // Simulate win1 timing out
    storageService.setLocalObject('dotos_w_' + win1.windowId, {
      id: win1.windowId,
      name: 'Child 1',
      heartbeat: Date.now() - 5000,
      messages: [],
    });
    Reflect.apply(Reflect.get(svc, 'scanForWindows') as () => void, svc, []);
    Reflect.apply(Reflect.get(svc, 'heartbeat') as () => void, svc, []);

    expect(window.localStorage.getItem('child-' + win1.windowId)).toBeNull();
    expect(storageService.getLocalObject<string[]>('parent-' + svc.id)).toEqual([win2.windowId]);

    // Clearing parent removes parent-<id> and remaining child-*
    svc.clear();
    expect(window.localStorage.getItem('parent-' + svc.id)).toBeNull();
    expect(window.localStorage.getItem('child-' + win2.windowId)).toBeNull();
  });

  it('S20-19 negative: QuotaExceededError in storageService.setLocalObject does not crash heartbeat or newWindow', () => {
    const svc = createService(storageService);
    const quotaErr = new DOMException('Quota exceeded', 'QuotaExceededError');
    spyOn(storageService, 'setLocalObject').and.throwError(quotaErr);

    const heartbeatFn = Reflect.get(svc, 'heartbeat') as () => void;
    expect(() => Reflect.apply(heartbeatFn, svc, [])).not.toThrow();
    expect(() => svc.newWindow()).not.toThrow();

    let payloadError: unknown = null;
    svc.sendMessage('peer-x', 'evt', {}, { blob: 'x' }).subscribe({
      error: (err: unknown) => {
        payloadError = err;
      },
    });
    expect(() => Reflect.apply(heartbeatFn, svc, [])).not.toThrow();
    expect(payloadError).toBe('StorageError');
  });

  it('S20-19: storage service reports false when the quota is exhausted or the value is not serializable', () => {
    const circular: Record<string, unknown> = {};
    circular['self'] = circular;
    expect(storageService.setLocalObject('k', circular)).toBe(false);
    expect(storageService.setLocalObject('k', { a: 1 })).toBe(true);
    const setItem = spyOn(Storage.prototype, 'setItem').and.throwError(new DOMException('Quota exceeded', 'QuotaExceededError'));
    expect(storageService.setLocalObject('k', { a: 2 })).toBe(false);
    setItem.and.callThrough();
  });

  it('S20-19 positive: normal message with payload is delivered and its payload key is cleaned up on receipt', () => {
    const svc = createService(storageService);
    const received: Message[] = [];
    svc.onMessage().subscribe((msg) => received.push(msg));

    const payloadKey = 'dotos_payload_ok-payload-1';
    storageService.setLocalObject(payloadKey, { items: [1, 2, 3] });
    storageService.setLocalObject('dotos_w_sender1', {
      id: 'sender1',
      name: 'Sender',
      heartbeat: Date.now(),
      messages: [
        {
          messageId: 'ok-payload-1',
          recipientId: svc.id,
          senderId: 'sender1',
          sendTime: Date.now(),
          type: MessageType.MESSAGE,
          event: 'withPayload',
          data: { ok: true },
          payload: true,
        },
      ],
    });

    Reflect.apply(Reflect.get(svc, 'scanForWindows') as () => void, svc, []);
    Reflect.apply(Reflect.get(svc, 'heartbeat') as () => void, svc, []);

    expect(received.length).toBe(1);
    expect(received[0].payload).toEqual({ items: [1, 2, 3] });
    expect(window.localStorage.getItem(payloadKey)).toBeNull();
    svc.clear();
  });
});
