/**
 * @fileoverview Regression tests for tree components and models (Wave 5B-1 Batch D8: S18-02, S18-03, S18-04).
 * @zh 树组件与节点模型回归单测（Wave 5B-1 Batch D8: S18-02, S18-03, S18-04）。
 */

import { ChangeDetectorRef, ElementRef, EventEmitter, Injector, NgZone, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { autorun } from 'mobx';
import { LocalStorageService } from '@dotos1/dui/core/storage';
import { TranslateService } from '@dotos1/dui/translator';
import { TreeNodeWrapperComponent } from './components/tree-node-wrapper.component';
import { TreeComponent } from './components/tree.component';
import { TreeDraggedElement } from './models/tree-dragged-element.model';
import { TreeNode } from './models/tree-node.model';
import { TreeModel } from './models/tree.model';

function createTranslatorStub(): TranslateService {
  const translator: TranslateService = Object.create(TranslateService.prototype);
  translator.instant = (key: string | Array<string>) => key;
  return translator;
}

function createTreeModel(getChildren?: (node: TreeNode) => Promise<Record<string, unknown>[]>): TreeModel {
  const model = new TreeModel(createTranslatorStub());
  if (getChildren) {
    model.setData({ nodes: [], options: { getChildren } });
  }
  return model;
}

describe('Tree fixes (W5B1-D8: S18-02, S18-03, S18-04)', () => {
  describe('T3_ts_dui-S18-03: TreeNodeWrapperComponent synchronous mouseAction', () => {
    function createWrapper(mouseAction: (name: string, ev: MouseEvent) => void) {
      const hostEl = document.createElement('div');
      const contentWrapper = document.createElement('div');
      contentWrapper.className = 'node-content-wrapper';
      const innerLabel = document.createElement('span');
      contentWrapper.appendChild(innerLabel);
      hostEl.appendChild(contentWrapper);
      document.body.appendChild(hostEl);

      const zoneCalls: string[] = [];
      const ngZone: NgZone = Object.create(NgZone.prototype);
      ngZone.runOutsideAngular = <T>(fn: () => T): T => fn();
      ngZone.run = <T>(fn: () => T): T => {
        zoneCalls.push('run');
        return fn();
      };

      const cmp = new TreeNodeWrapperComponent(new ElementRef(hostEl), ngZone);
      const fakeNode: TreeNode = Object.create(TreeNode.prototype);
      fakeNode.mouseAction = (actionName: string, event: MouseEvent) => mouseAction(actionName, event);
      cmp.node = fakeNode;
      cmp.ngOnInit();
      return { cmp, hostEl, innerLabel, zoneCalls };
    }

    it('negative: contextMenu / click preventDefault and stopPropagation take effect synchronously during DOM dispatch', () => {
      let parentReceivedClick = false;
      const parentEl = document.createElement('div');
      parentEl.addEventListener('click', () => {
        parentReceivedClick = true;
      });
      document.body.appendChild(parentEl);

      const { cmp, hostEl, innerLabel } = createWrapper((actionName, event) => {
        if (actionName === 'contextMenu') {
          event.preventDefault();
        }
        if (actionName === 'click') {
          event.stopPropagation();
        }
      });
      parentEl.appendChild(hostEl);

      const ctxEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      innerLabel.dispatchEvent(ctxEvent);
      // Must be prevented synchronously without waiting for setTimeout(0)
      expect(ctxEvent.defaultPrevented).toBe(true);

      const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
      innerLabel.dispatchEvent(clickEvent);
      expect(parentReceivedClick).toBe(false);

      cmp.ngOnDestroy();
      parentEl.remove();
    });

    it('negative: ngOnDestroy stops subsequent events from invoking mouseAction', () => {
      const calls: string[] = [];
      const { cmp, hostEl, innerLabel } = createWrapper((name) => calls.push(name));
      cmp.ngOnDestroy();

      innerLabel.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      innerLabel.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      expect(calls).toEqual([]);
      hostEl.remove();
    });

    it('positive: click/dblClick/contextMenu run inside NgZone and mouseOver/mouseOut run outside NgZone', () => {
      const calls: string[] = [];
      const { cmp, hostEl, innerLabel, zoneCalls } = createWrapper((name) => calls.push(name));

      innerLabel.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      innerLabel.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      innerLabel.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
      expect(calls).toEqual(['click', 'dblClick', 'contextMenu']);
      expect(zoneCalls.length).toBe(3);

      innerLabel.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      innerLabel.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      expect(calls).toEqual(['click', 'dblClick', 'contextMenu', 'mouseOver', 'mouseOut']);
      expect(zoneCalls.length).toBe(3);

      cmp.ngOnDestroy();
      hostEl.remove();
    });
  });

  describe('T3_ts_dui-S18-02: TreeComponent.loadPath terminates when target node is missing', () => {
    function createTreeComponent(treeModel: TreeModel): TreeComponent {
      const ngZone: NgZone = Object.create(NgZone.prototype);
      ngZone.runOutsideAngular = <T>(fn: () => T): T => fn();
      ngZone.run = <T>(fn: () => T): T => fn();
      const cdr: ChangeDetectorRef = Object.create(ChangeDetectorRef.prototype);
      cdr.detectChanges = () => undefined;
      cdr.markForCheck = () => undefined;
      const localStore: LocalStorageService = Object.create(LocalStorageService.prototype);
      const http: HttpClient = Object.create(HttpClient.prototype);

      const injector = Injector.create({ providers: [] });
      return runInInjectionContext(
        injector,
        () =>
          new TreeComponent(
            treeModel,
            new TreeDraggedElement(),
            localStore,
            http,
            createTranslatorStub(),
            ngZone,
            new ElementRef(document.createElement('div')),
            cdr
          )
      );
    }

    it('negative: stops after a single loadNodeChildren attempt when a path segment does not exist', async () => {
      let calls = 0;
      const getChildren = async () => {
        calls++;
        return [{ id: 'other', name: 'Other' }];
      };
      const model = createTreeModel(getChildren);
      model.setData({
        nodes: [{ id: 'root', name: 'Root', hasChildren: true }],
        options: { getChildren },
      });
      const tree = createTreeComponent(model);

      tree.loadPath(['root', 'missing-node']);
      // Flush several microtask rounds to confirm no infinite recursion occurs
      for (let i = 0; i < 6; i++) {
        await Promise.resolve();
      }

      expect(calls).toBe(1);
      tree.ngOnDestroy();
    });

    it('negative: terminates immediately without microtask hang when getChildren is not configured', async () => {
      const model = createTreeModel();
      model.setData({
        nodes: [{ id: 'root', name: 'Root', hasChildren: true }],
      });
      const tree = createTreeComponent(model);
      const rootNode = model.getNodeById('root');
      let loadCalls = 0;
      const origLoad = rootNode.loadNodeChildren.bind(rootNode);
      rootNode.loadNodeChildren = () => {
        loadCalls++;
        return origLoad();
      };

      tree.loadPath(['root', 'missing']);
      for (let i = 0; i < 6; i++) {
        await Promise.resolve();
      }

      // 展开时节点自动加载一次，loadPath 自己再试一次，到此为止
      expect(loadCalls).toBe(2);
      tree.ngOnDestroy();
    });

    it('negative: ngOnDestroy cancels follow-up loadPath recursion after pending load resolves', async () => {
      let resolveLoad!: (children: Record<string, unknown>[]) => void;
      const getChildren = () =>
        new Promise<Record<string, unknown>[]>((resolve) => {
          resolveLoad = resolve;
        });
      const model = createTreeModel(getChildren);
      model.setData({
        nodes: [{ id: 'root', name: 'Root', hasChildren: true }],
        options: { getChildren },
      });
      const tree = createTreeComponent(model);
      let loadPathCalls = 0;
      const origLoadPath = tree.loadPath.bind(tree);
      tree.loadPath = (paths, visited) => {
        loadPathCalls++;
        return origLoadPath(paths, visited);
      };

      tree.loadPath(['root', 'child1']);
      expect(loadPathCalls).toBe(1);

      tree.ngOnDestroy();
      resolveLoad([{ id: 'child1', name: 'Child 1' }]);
      await Promise.resolve();
      await Promise.resolve();

      expect(loadPathCalls).toBe(1);
    });

    it('positive: lazily loads multi-level path and activates the target leaf node', async () => {
      let calls = 0;
      const getChildren = async (node: TreeNode) => {
        calls++;
        if (String(node.id) === 'root') {
          return [{ id: 'folder', name: 'Folder', hasChildren: true }];
        }
        if (String(node.id) === 'folder') {
          return [{ id: 'leaf', name: 'Leaf', hasChildren: false }];
        }
        return [];
      };
      const model = createTreeModel(getChildren);
      model.setData({
        nodes: [{ id: 'root', name: 'Root', hasChildren: true }],
        options: { getChildren },
      });
      const tree = createTreeComponent(model);

      tree.loadPath(['root', 'folder', 'leaf']);
      for (let i = 0; i < 10; i++) {
        await Promise.resolve();
      }

      const leaf = model.getNodeById('leaf');
      expect(leaf).toBeDefined();
      expect(leaf.isActive).toBe(true);
      expect(calls).toBe(2);
      tree.ngOnDestroy();
    });
  });

  describe('T3_ts_dui-S18-04: TreeNode.loadNodeChildren deduplication & dispose/stale protection', () => {
    const waitMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    it('negative: default-expanded lazy node triggers getChildren only once (both slow and fast responses)', async () => {
      // Case A: slow async getChildren still pending when 10ms timer fires
      let slowCalls = 0;
      let resolveSlow!: (v: Record<string, unknown>[]) => void;
      const slowGetChildren = () => {
        slowCalls++;
        return new Promise<Record<string, unknown>[]>((resolve) => {
          resolveSlow = resolve;
        });
      };
      const modelA = createTreeModel(slowGetChildren);
      modelA.setData({
        nodes: [{ id: 'p1', name: 'Parent 1', hasChildren: true, isExpanded: true }],
        options: { getChildren: slowGetChildren },
      });

      await waitMs(30);
      expect(slowCalls).toBe(1);

      resolveSlow([{ id: 'c1', name: 'Child 1' }]);
      await Promise.resolve();
      await Promise.resolve();
      expect(modelA.getNodeById('c1')).toBeDefined();
      modelA.dispose();

      // Case B: fast microtask getChildren finishes before 10ms timer fires
      let fastCalls = 0;
      const fastGetChildren = async () => {
        fastCalls++;
        return [{ id: 'c2', name: 'Child 2' }];
      };
      const modelB = createTreeModel(fastGetChildren);
      modelB.setData({
        nodes: [{ id: 'p2', name: 'Parent 2', hasChildren: true, isExpanded: true }],
        options: { getChildren: fastGetChildren },
      });
      await Promise.resolve();
      await Promise.resolve();

      await waitMs(30);
      expect(fastCalls).toBe(1);
      expect(modelB.getNodeById('c2')).toBeDefined();
      modelB.dispose();
    });

    it('negative: stale loadNodeChildren response after dispose/update does not overwrite nodeRegistry or create orphan children', async () => {
      let resolveStale!: (v: Record<string, unknown>[]) => void;
      let callCount = 0;
      const getChildren = () => {
        callCount++;
        if (callCount === 1) {
          return new Promise<Record<string, unknown>[]>((resolve) => {
            resolveStale = resolve;
          });
        }
        return Promise.resolve([{ id: 'shared-child', name: 'Fresh Child' }]);
      };

      const model = createTreeModel(getChildren);
      model.setData({
        nodes: [{ id: 'root', name: 'Old Root', hasChildren: true }],
        options: { getChildren },
      });

      const oldRoot = model.getNodeById('root');
      const stalePromise = oldRoot.loadNodeChildren();

      // Rebuild tree before oldRoot's promise resolves
      model.setData({
        nodes: [
          {
            id: 'root',
            name: 'New Root',
            children: [{ id: 'shared-child', name: 'New Tree Child' }],
          },
        ],
        options: { getChildren },
      });
      const freshChild = model.getNodeById('shared-child');
      expect(freshChild.data.name).toBe('New Tree Child');

      // Now stale promise resolves with same id 'shared-child'
      resolveStale([{ id: 'shared-child', name: 'Stale Orphan Child' }]);
      await stalePromise;
      await Promise.resolve();

      // nodeRegistry must still point to the fresh node, and oldRoot must remain disposed with no children
      expect(model.getNodeById('shared-child')).toBe(freshChild);
      expect(model.getNodeById('shared-child').data.name).toBe('New Tree Child');
      expect(oldRoot.children).toBeNull();
      model.dispose();
    });

    it('negative: repeated node.dispose() is idempotent and does not throw or corrupt nodeRegistry', () => {
      const model = createTreeModel();
      model.setData({
        nodes: [
          {
            id: 'root',
            name: 'Root',
            children: [{ id: 'child-1', name: 'Child 1' }],
          },
        ],
      });

      const oldRoot = model.getNodeById('root');
      const oldChild = model.getNodeById('child-1');

      expect(() => oldRoot.dispose()).not.toThrow();
      expect(() => oldRoot.dispose()).not.toThrow();
      expect(() => oldChild.dispose()).not.toThrow();

      // Re-populate with same IDs; re-disposing old nodes must not throw or remove fresh registry entries
      model.setData({
        nodes: [{ id: 'root', name: 'Fresh Root', children: [{ id: 'child-1', name: 'Fresh Child 1' }] }],
      });
      const freshRoot = model.getNodeById('root');
      expect(() => oldRoot.dispose()).not.toThrow();
      expect(model.getNodeById('root')).toBe(freshRoot);
      model.dispose();
    });

    it('negative: live MobX autorun reading oldNode properties across setData/update does not throw', () => {
      const model = createTreeModel();
      model.setData({
        nodes: [
          {
            id: 'root',
            name: 'Root v1',
            isExpanded: true,
            children: [{ id: 'c1', name: 'Child v1' }],
          },
        ],
      });

      const oldRoot = model.getNodeById('root');
      const snapshots: Array<{ id: unknown; isExpanded: boolean; isActive: boolean; isFocused: boolean; hasOptions: boolean; childCount: number }> = [];
      const stopAutorun = autorun(() => {
        snapshots.push({
          id: oldRoot.id,
          isExpanded: oldRoot.isExpanded,
          isActive: oldRoot.isActive,
          isFocused: oldRoot.isFocused,
          hasOptions: Boolean(oldRoot.options),
          childCount: oldRoot.children ? oldRoot.children.length : 0,
        });
      });

      // Trigger setData() and update(), which dispose oldRoot inside @action while mutating observables
      expect(() => {
        model.setData({
          nodes: [
            {
              id: 'root',
              name: 'Root v2',
              isExpanded: false,
              children: [{ id: 'c2', name: 'Child v2' }],
            },
          ],
        });
        model.update();
      }).not.toThrow();

      expect(snapshots.length).toBeGreaterThanOrEqual(2);
      expect(snapshots[snapshots.length - 1].id).toBe('root');
      expect(snapshots[snapshots.length - 1].hasOptions).toBe(true);
      expect(snapshots[snapshots.length - 1].childCount).toBe(0);

      stopAutorun();
      model.dispose();
    });

    it('加载完成事件里再次刷新会重新请求，不被去重吞掉', async () => {
      let calls = 0;
      const getChildren = async () => [{ id: `c${++calls}`, name: 'c' }];
      const model = createTreeModel(getChildren);
      model.setData({ nodes: [{ id: 'root', name: 'Root', hasChildren: true }], options: { getChildren } });
      const root = model.getNodeById('root');
      model.setEvents({ loadNodeChildren: new EventEmitter(), event: new EventEmitter() });
      let again: Promise<void> | undefined;
      const sub = model.subscribe('loadNodeChildren', () => {
        again ??= root.loadNodeChildren();
      });
      await root.loadNodeChildren();
      await again;
      sub.unsubscribe();
      expect(calls).toBe(2);
      expect(model.getNodeById('c2')).toBeDefined();
      model.dispose();
    });

    it('positive: sequential explicit loadNodeChildren calls still refresh children properly', async () => {
      let version = 0;
      const getChildren = async () => {
        version++;
        return [{ id: `child-v${version}`, name: `Version ${version}` }];
      };

      const model = createTreeModel(getChildren);
      model.setData({
        nodes: [{ id: 'root', name: 'Root', hasChildren: true }],
        options: { getChildren },
      });

      const root = model.getNodeById('root');
      await root.loadNodeChildren();
      expect(model.getNodeById('child-v1')).toBeDefined();

      await root.loadNodeChildren();
      expect(model.getNodeById('child-v2')).toBeDefined();
      expect(version).toBe(2);
      model.dispose();
    });
  });
});
