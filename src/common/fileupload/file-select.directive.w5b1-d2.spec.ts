/**
 * @fileoverview Wave 5B-1 Batch D2 regression tests for `FileSelectDirective` (T3_ts_dui-S04-02, T3_ts_dui-S04-03).
 * @zh Wave 5B-1 Batch D2 回归测试：`FileSelectDirective`（资源泄漏与 `allowedFileType` 契约一致性）。
 */

import { ElementRef } from '@angular/core';
import { FileSelectDirective } from './file-select.directive';
import { FileUploader, ImageResult } from './file-uploader';

interface MockInputElement {
  files: File[];
  attributes: Record<string, string>;
  value: string;
}

class FakeFileReader {
  static readCount = 0;
  static nextResult = 'data:image/png;base64,AAAA';
  result: string | ArrayBuffer | null = null;
  onload: ((ev: ProgressEvent<FileReader>) => void) | null = null;

  readAsDataURL(_blob: Blob): void {
    FakeFileReader.readCount++;
    this.result = FakeFileReader.nextResult;
    if (this.onload) {
      this.onload({} as ProgressEvent<FileReader>);
    }
  }
}

function createDirective(
  files: File[],
  uploader?: FileUploader
): { directive: FileSelectDirective; nativeEl: MockInputElement } {
  const nativeEl: MockInputElement = {
    files,
    attributes: {},
    value: 'C:\\fakepath\\sample',
  };
  const elementRef = new ElementRef(nativeEl);
  const directive = new FileSelectDirective(elementRef, null, []);
  directive.uploader = uploader;
  return { directive, nativeEl };
}

describe('FileSelectDirective (W5B1-D2: S04-02 & S04-03)', () => {
  let originalCreateObjectURL: typeof URL.createObjectURL | undefined;
  let originalRevokeObjectURL: typeof URL.revokeObjectURL | undefined;
  let originalFileReader: typeof FileReader;
  let createObjectURLSpy: jasmine.Spy;
  let revokeObjectURLSpy: jasmine.Spy;
  let createElementSpy: jasmine.Spy;
  let origCreateElement: typeof document.createElement;
  let canvasCreatedCount: number;

  beforeEach(() => {
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    originalFileReader = globalThis.FileReader;
    FakeFileReader.readCount = 0;
    FakeFileReader.nextResult = 'data:image/png;base64,AAAA';
    Object.defineProperty(globalThis, 'FileReader', {
      configurable: true,
      writable: true,
      value: FakeFileReader,
    });

    let counter = 0;
    createObjectURLSpy = jasmine.createSpy('createObjectURL').and.callFake(() => `blob:mock-${++counter}`);
    revokeObjectURLSpy = jasmine.createSpy('revokeObjectURL');
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLSpy,
    });

    canvasCreatedCount = 0;
    origCreateElement = document.createElement.bind(document);
    createElementSpy = spyOn(document, 'createElement').and.callFake((tagName: string) => {
      if (tagName.toLowerCase() === 'canvas') {
        canvasCreatedCount++;
      }
      return origCreateElement(tagName);
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'FileReader', {
      configurable: true,
      writable: true,
      value: originalFileReader,
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: originalRevokeObjectURL,
    });
    expect(createElementSpy).toBeDefined();
  });

  describe('S04-02: ObjectURL leak and unconditional Base64/Canvas processing', () => {
    it('negative: does NOT allocate ObjectURL, read DataURL, or resize when imageSelected has no subscribers', async () => {
      const bigZip = new File(['zip-binary-content'], 'archive.zip', { type: 'application/zip' });
      const uploader = new FileUploader({ url: '/upload' });
      const { directive } = createDirective([bigZip], uploader);
      directive.ngOnChanges();

      expect(uploader.options.resize).toBeUndefined();

      const selected: Array<File[] | FileList | File> = [];
      directive.onFileSelected.subscribe((v) => selected.push(v));

      await directive.readFiles(new Event('change'));

      expect(selected).toEqual([bigZip]);
      expect(uploader.queue.length).toBe(1);
      expect(createObjectURLSpy).not.toHaveBeenCalled();
      expect(FakeFileReader.readCount).toBe(0);
      expect(canvasCreatedCount).toBe(0);
    });

    it('negative: skips ObjectURL and Base64 reading for non-image files even when imageSelected IS observed', async () => {
      const docFile = new File(['well log data'], 'well.las', { type: 'application/octet-stream' });
      const uploader = new FileUploader({ url: '/upload' });
      const { directive } = createDirective([docFile], uploader);
      directive.ngOnChanges();

      const images: ImageResult[] = [];
      directive.imageSelected.subscribe((r) => images.push(r));

      await directive.readFiles(new Event('change'));

      expect(uploader.queue.length).toBe(1);
      expect(images.length).toBe(0);
      expect(createObjectURLSpy).not.toHaveBeenCalled();
      expect(FakeFileReader.readCount).toBe(0);
      expect(canvasCreatedCount).toBe(0);
    });

    it('positive: emits ImageResult without resizing when no explicit resize config, and revokes ObjectURLs on re-select & destroy', async () => {
      const img1 = new File(['fake-png-1'], 'photo1.png', { type: 'image/png' });
      const img2 = new File(['fake-png-2'], 'photo2.png', { type: 'image/png' });
      const uploader = new FileUploader({ url: '/upload' });
      const { directive, nativeEl } = createDirective([img1], uploader);
      directive.ngOnChanges();

      const results: ImageResult[] = [];
      directive.imageSelected.subscribe((r) => results.push(r));

      await directive.readFiles(new Event('change'));
      expect(results.length).toBe(1);
      expect(results[0].url).toBe('blob:mock-1');
      expect(results[0].dataURL).toBe('data:image/png;base64,AAAA');
      expect(results[0].resized).toBeUndefined();
      expect(FakeFileReader.readCount).toBe(1);
      expect(canvasCreatedCount).toBe(0);

      // Re-selecting revokes previous selection's ObjectURL
      nativeEl.files = [img2];
      await directive.readFiles(new Event('change'));
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-1');
      expect(results.length).toBe(2);
      expect(results[1].url).toBe('blob:mock-2');

      // Destroying directive revokes remaining ObjectURL
      directive.ngOnDestroy();
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-2');
    });

    it('positive: invokes resize pipeline only when explicit resize options are configured', async () => {
      const originalImage = globalThis.Image;
      class FakeImage {
        width = 400;
        height = 200;
        onload: (() => void) | null = null;
        onerror: ((err: unknown) => void) | null = null;
        set src(_v: string) {
          queueMicrotask(() => {
            if (this.onload) {
              this.onload();
            }
          });
        }
      }
      Object.defineProperty(globalThis, 'Image', {
        configurable: true,
        writable: true,
        value: FakeImage,
      });

      const drawImageSpy = jasmine.createSpy('drawImage');
      const fakeCtx = { drawImage: drawImageSpy };
      createElementSpy.and.callFake((tagName: string) => {
        const el = origCreateElement(tagName);
        if (tagName.toLowerCase() === 'canvas') {
          canvasCreatedCount++;
          Object.defineProperty(el, 'getContext', {
            configurable: true,
            value: () => fakeCtx,
          });
          Object.defineProperty(el, 'toDataURL', {
            configurable: true,
            value: () => 'data:image/jpeg;base64,BBBB',
          });
        }
        return el;
      });

      try {
        const img = new File(['fake-png'], 'avatar.png', { type: 'image/png' });
        const uploader = new FileUploader({ url: '/upload', resize: { maxWidth: 200 } });
        const { directive } = createDirective([img], uploader);
        directive.ngOnChanges();

        const results: ImageResult[] = [];
        directive.imageSelected.subscribe((r) => results.push(r));

        await directive.readFiles(new Event('change'));

        expect(canvasCreatedCount).toBe(1);
        expect(drawImageSpy).toHaveBeenCalledTimes(1);
        expect(results[0].resized).toEqual({
          dataURL: 'data:image/jpeg;base64,BBBB',
          type: 'image/jpeg',
        });
      } finally {
        Object.defineProperty(globalThis, 'Image', {
          configurable: true,
          writable: true,
          value: originalImage,
        });
      }
    });
  });

  describe('S04-03: Unified allowedFileType contract across accept, FileUploader queue, and imageSelected', () => {
    it('positive & negative: dotted extensions [".JPG", ".PNG"] accept PNG in both queue and imageSelected, and reject PDF/no-dot', async () => {
      const uploader = new FileUploader({
        url: '/upload',
        allowedFileType: ['.JPG', '.PNG'],
      });
      const png = new File(['png'], 'avatar.PNG', { type: 'image/png' });
      const pdf = new File(['pdf'], 'spec.pdf', { type: 'application/pdf' });
      const noDot = new File(['x'], 'png', { type: 'text/plain' });
      const { directive } = createDirective([png, pdf, noDot], uploader);
      directive.ngOnChanges();

      expect(directive.accept).toBe('.jpg,.jpeg,.jpe,.jfif,.png');

      const results: ImageResult[] = [];
      directive.imageSelected.subscribe((r) => results.push(r));

      await directive.readFiles(new Event('change'));

      // FileUploader queue accepts only avatar.PNG (previously rejected ALL files!)
      expect(uploader.queue.map((item) => item.file.name)).toEqual(['avatar.PNG']);
      // imageSelected emits valid preview for png, Extension Not Allowed for pdf & noDot (without leaking ObjectURL for rejected ones)
      expect(results.length).toBe(3);
      expect(results[0].error).toBeUndefined();
      expect(results[0].dataURL).toBe('data:image/png;base64,AAAA');
      expect(results[1].error instanceof Error).toBe(true);
      expect((results[1].error as Error).message).toBe('Extension Not Allowed');
      expect(results[1].url).toBe('');
      expect(results[2].error instanceof Error).toBe(true);
      expect((results[2].error as Error).message).toBe('Extension Not Allowed');
      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    });

    it('positive & negative: MIME class ["image"] generates valid HTML accept="image/*" and matches image files in both queue and imageSelected', async () => {
      const uploader = new FileUploader({
        url: '/upload',
        allowedFileType: ['image'],
      });
      const jpg = new File(['jpg'], 'pic.jpg', { type: 'image/jpeg' });
      const pdf = new File(['pdf'], 'doc.pdf', { type: 'application/pdf' });
      const { directive } = createDirective([jpg, pdf], uploader);
      directive.ngOnChanges();

      expect(directive.accept).toBe('image/*');

      FakeFileReader.nextResult = 'data:image/jpeg;base64,CCCC';
      const results: ImageResult[] = [];
      directive.imageSelected.subscribe((r) => results.push(r));

      await directive.readFiles(new Event('change'));

      expect(uploader.queue.map((item) => item.file.name)).toEqual(['pic.jpg']);
      expect(results.length).toBe(2);
      expect(results[0].error).toBeUndefined();
      expect(results[0].dataURL).toBe('data:image/jpeg;base64,CCCC');
      expect(results[1].error instanceof Error).toBe(true);
      expect((results[1].error as Error).message).toBe('Extension Not Allowed');
    });

    it('只写了 .JPG 时，手机照片 .JPEG 与直接 addToQueue（拖放）同样放行', () => {
      const uploader = new FileUploader({ url: '/upload', allowedFileType: ['.JPG'] });
      uploader.addToQueue([
        new File(['a'], 'IMG_01.JPEG', { type: 'image/jpeg' }),
        new File(['b'], '扫描件.JPG', { type: '' }),
        new File(['c'], 'spec.pdf', { type: 'application/pdf' }),
      ]);
      expect(uploader.queue.map((item) => item.file.name)).toEqual(['IMG_01.JPEG', '扫描件.JPG']);
    });
  });
});
