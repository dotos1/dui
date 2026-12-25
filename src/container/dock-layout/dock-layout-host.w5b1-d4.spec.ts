import { DockLayoutHostComponent } from './dock-layout-host.component';
import { ItemType } from './utils/types';

type HostArgs = ConstructorParameters<typeof DockLayoutHostComponent>;

function stub<T>(members: object): T {
  return Object.assign(Object.create(null), members);
}

function createHost() {
  const calls: string[] = [];
  const el = document.createElement('div');
  document.body.appendChild(el);
  const host = new DockLayoutHostComponent(
    stub<HostArgs[0]>({ instant: (key: string) => key }),
    stub<HostArgs[1]>({ nativeElement: el }),
    stub<HostArgs[2]>({ attachView: () => calls.push('attach'), detachView: () => calls.push('detach') }),
    stub<HostArgs[3]>({ refreshTheme: () => undefined }),
    stub<HostArgs[4]>({
      createComponent: () => ({
        hostView: { rootNodes: [document.createElement('span')] },
        instance: { parent: { dispose: () => calls.push('dispose') } },
        destroy: () => calls.push('destroy'),
      }),
    }),
  );
  host.dockLayout.loadLayout({
    root: {
      type: ItemType.stack,
      content: [
        { type: ItemType.component, id: 'a', componentType: 'p' },
        { type: ItemType.component, id: 'b', componentType: 'p' },
      ],
    },
  });
  calls.length = 0;
  return { host, calls, el };
}

describe('DockLayoutHostComponent 面板释放', () => {
  it('用户关闭单个面板：面板被 dispose 并销毁', () => {
    const { host, calls, el } = createHost();
    const item = host.dockLayout.findFirstComponentItemById('a');
    item.parentItem.removeChild(item, false);
    expect(calls).toEqual(['detach', 'dispose', 'destroy']);
    host.ngOnDestroy();
    el.remove();
  });

  it('离开页面：视图全部脱离变更检测，但不当成用户关闭面板（保住恢复记录）', () => {
    const { host, calls, el } = createHost();
    const container = host.dockLayout.findFirstComponentItemById('a').container;
    host.ngOnDestroy();
    expect(calls).toEqual(['detach', 'detach']);
    expect(host.getComponentRef(container)).toBeUndefined();
    el.remove();
  });
});
