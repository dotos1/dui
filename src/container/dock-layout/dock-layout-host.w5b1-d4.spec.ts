import { DockLayoutHostComponent } from './dock-layout-host.component';
import { ItemType } from './utils/types';

type HostArgs = ConstructorParameters<typeof DockLayoutHostComponent>;

function createHost() {
  const calls: string[] = [];
  const el = document.createElement('div');
  document.body.appendChild(el);
  const host = new DockLayoutHostComponent(
    { instant: (key: string) => key } as unknown as HostArgs[0],
    { nativeElement: el } as unknown as HostArgs[1],
    { attachView: () => calls.push('attach'), detachView: () => calls.push('detach') } as unknown as HostArgs[2],
    { refreshTheme: () => undefined } as unknown as HostArgs[3],
    {
      createComponent: () => ({
        hostView: { rootNodes: [document.createElement('span')] },
        instance: { parent: { dispose: () => calls.push('dispose') } },
        destroy: () => calls.push('destroy'),
      }),
    } as unknown as HostArgs[4],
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
