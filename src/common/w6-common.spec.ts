import { Subject, of } from 'rxjs';
import { DialogService } from './dialogs/services/dialog.service';
import { getDropData } from './dnd/dnd-utils';
import { FileUploader } from './fileupload/file-uploader';
import { FileItem } from './fileupload/file-item';
import { InlineSVGComponent } from './inline-svg/inline-svg.component';
import { LoadingService } from './loading/services/loading.service';

function call(proto: object, name: string, self: object, ...args: unknown[]): unknown {
  return Reflect.apply(Reflect.get(proto, name), self, args);
}

describe('Wave6 common 加固', () => {
  describe('DialogService.openDraggable', () => {
    function open(dialogElement: HTMLElement, draggableClass?: string) {
      const opened = new Subject<void>();
      const closed = new Subject<void>();
      const ref = { id: 'd1', componentInstance: {}, afterOpened: () => opened, afterClosed: () => closed, close: () => undefined };
      const drag = jasmine.createSpyObj('drag', ['dispose', 'withHandles', 'withRootElement', 'withBoundaryElement']);
      const self = {
        _dialogService: { open: () => ref },
        _componentMap: new Map<string, unknown>(),
        _document: { getElementById: () => dialogElement },
        _dragDrop: { createDrag: jasmine.createSpy('createDrag').and.returnValue(drag) },
        _renderer2: { addClass: jasmine.createSpy('addClass').and.callFake((el: Element, name: string) => el.classList.add(name)) },
      };
      call(DialogService.prototype, 'openDraggable', self, { component: class {}, config: {}, draggableClass });
      return { opened, closed, self };
    }

    it('关闭后才到达的 afterOpened 不再创建 DragRef', () => {
      const { opened, closed, self } = open(document.createElement('div'));
      closed.next();
      opened.next();
      expect(self._dragDrop.createDrag).not.toHaveBeenCalled();
    });

    it('对话框没有子元素时不抛错；正常打开照旧创建 DragRef', () => {
      const { opened, self } = open(document.createElement('div'), 'x');
      expect(() => opened.next()).not.toThrow();
      expect(self._dragDrop.createDrag).toHaveBeenCalled();
      expect(self._renderer2.addClass).not.toHaveBeenCalled();
    });
  });

  describe('getDropData', () => {
    const event = (raw: string): DragEvent => {
      const e = new Event('drop');
      Object.defineProperty(e, 'dataTransfer', { value: { types: ['application/x-dnd'], getData: () => raw } });
      return e as DragEvent;
    };

    it('空字符串或非 JSON 返回空对象', () => {
      spyOn(console, 'warn');
      for (const external of [true, false]) {
        expect(getDropData(event(''), external)).toEqual({});
        expect(getDropData(event('abc{'), external)).toEqual({});
      }
    });

    it('合法 JSON 照常解析', () => {
      expect(getDropData(event('{"data":1,"type":"t"}'), false)).toEqual({ data: 1, type: 't' });
    });
  });

  describe('FileUploader', () => {
    const create = () => new FileUploader({ url: '/u', autoUpload: false });

    it('对队列里不存在的项操作不抛错', () => {
      const uploader = create();
      uploader.addToQueue([new File(['a'], 'a.txt')]);
      const stranger = Object.create(FileItem.prototype) as FileItem;
      expect(() => uploader.removeFromQueue(stranger)).not.toThrow();
      expect(() => uploader.uploadItem(stranger)).not.toThrow();
      expect(() => uploader.cancelItem(stranger)).not.toThrow();
      expect(uploader.queue.length).toBe(1);
    });

    it('移除最后一项后总进度为 0 而不是 NaN', () => {
      const uploader = create();
      uploader.addToQueue([new File(['a'], 'a.txt')]);
      uploader.removeFromQueue(uploader.queue[0]);
      expect(uploader.queue.length).toBe(0);
      expect(uploader.progress).toBe(0);
    });

    it('总字节数为 0 时单项进度为 0；正常进度不变', () => {
      const xhr = { upload: {} as { onprogress?: (e: object) => void }, open: () => undefined, send: () => undefined, setRequestHeader: () => undefined };
      // 替身：构造器返回固定对象
      const original = window.XMLHttpRequest;
      Object.assign(window, { XMLHttpRequest: function () { return xhr; } });
      const uploader = create();
      uploader.addToQueue([new File([], 'empty.txt')]);
      const seen: number[] = [];
      uploader.onProgressItem = (item: FileItem, progress: number) => {
        seen.push(progress);
        return { fileItem: item, progress };
      };
      uploader.uploadItem(uploader.queue[0]);
      xhr.upload.onprogress?.({ lengthComputable: true, loaded: 0, total: 0 });
      xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
      window.XMLHttpRequest = original;
      expect(seen).toEqual([0, 25]);
    });
  });

  it('InlineSVGComponent 没有 content/context 时不插入', () => {
    const insertEl = jasmine.createSpy('insertEl');
    const self = { _inlineSVGService: { insertEl }, _el: { nativeElement: {} } };
    call(InlineSVGComponent.prototype, '_updateContent', self);
    expect(insertEl).not.toHaveBeenCalled();
    call(InlineSVGComponent.prototype, '_updateContent', { ...self, context: {}, content: {} });
    expect(insertEl).toHaveBeenCalledTimes(1);
  });

  it('LoadingService.setValue 在加载器未激活时返回 false', () => {
    const self = { _context: { main: { subject: of() } } };
    expect(call(LoadingService.prototype, 'setValue', self, 'main', 50)).toBe(false);
  });
});
