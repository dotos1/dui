/**
 * @fileoverview Regression test: exeHistoryNode on an empty tree.
 * @zh 空树回放历史节点不得报错（IDOS 走查 X1）。
 */

import { TreeComponent } from './components/tree.component';

describe('TreeComponent.exeHistoryNode', () => {
  it('空树直接返回，不读取根节点的 data，也不触发点击', () => {
    let clicks = 0;
    const component: TreeComponent = Object.create(TreeComponent.prototype);
    Object.assign(component, {
      treeModel: { getFirstRoot: () => undefined, setActiveNode: () => undefined },
      config: { click: () => { clicks++; } },
    });

    expect(() => component.exeHistoryNode()).not.toThrow();
    expect(clicks).toBe(0);
  });
});
