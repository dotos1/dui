/**
 * @fileoverview Module `src/common/fileupload/file-select.directive.ts` providing file select directive definitions and implementation.
 * @zh 模块文件 `src/common/fileupload/file-select.directive.ts`，提供文件下拉选择指令相关的定义与实现。
 */

import {
  Directive, EventEmitter, ElementRef, Input, Host,
  HostListener, Output, Optional, Inject, InjectionToken, HostBinding, OnChanges, OnDestroy
} from '@angular/core';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { NgModel } from '@angular/forms';
import {
  FileUploader, FileUploaderOptions, ResizeOptions, ImageFileProcessor, ImageResult, FilterFunction
} from './file-uploader';
import { FileLikeObject } from './file-like-object';
import { FileType } from './file-type';
import { fileToDataURL, getImageTypeFromDataUrl, resizeImage } from './utils';

/**
 * Mapping from {@link FileType.getMimeClass} category names to valid HTML `<input accept>` values.
 * @zh {@link FileType.getMimeClass} 类别名到合法 HTML `<input accept>` 值的映射表。
 */
const MIME_CLASS_ACCEPT_MAP: Readonly<Record<string, string>> = {
  image: 'image/*',
  video: 'video/*',
  audio: 'audio/*',
  pdf: 'application/pdf,.pdf',
  doc: '.doc,.docx,.txt,.odt,.rtf',
  xls: '.xls,.xlsx,.ods',
  ppt: '.ppt,.pptx,.pps,.ppsx,.odp',
  compress: '.zip,.rar,.7z,.tar,.gz,.bz2',
};

/**
 * Known image file extensions used when a `File` object lacks a `type` MIME header.
 * @zh 当 `File` 缺少 MIME `type` 时用于识别图片文件的扩展名集合。
 */
const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set<string>([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg', '.ico', '.tif', '.tiff', '.avif', '.psd',
]);

/**
 * Extracts a lowercase extension with leading dot (e.g. `.png`), or `''` if none exists.
 * @zh 提取带前导点号的小写扩展名（如 `.png`），无扩展名时返回 `''`。
 */
function getFileExtension(name: string | undefined): string {
  if (!name) {
    return '';
  }
  const dotIdx = name.lastIndexOf('.');
  return dotIdx > 0 && dotIdx < name.length - 1 ? name.slice(dotIdx).toLowerCase() : '';
}

/**
 * Determines whether a file is an image based on MIME type or file extension.
 * @zh 根据 MIME 类型或文件扩展名判断文件是否为图片。
 */
function isImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) {
    return true;
  }
  if (FileType.mime_psd.indexOf(mime) !== -1) {
    return true;
  }
  const ext = getFileExtension(file.name);
  return ext !== '' && IMAGE_EXTENSIONS.has(ext);
}

/**
 * Checks whether explicit resize configuration parameters were provided.
 * @zh 判断是否显式配置了图片缩放参数（`maxWidth`/`maxHeight`/`quality`/`type`）。
 */
function hasExplicitResizeOptions(options?: ResizeOptions): boolean {
  if (!options) {
    return false;
  }
  return options.maxWidth !== undefined
    || options.maxHeight !== undefined
    || options.quality !== undefined
    || options.type !== undefined;
}

/**
 * Converts an `allowedFileType` list (dotted extensions, MIME types, or `FileType` classes)
 * into a valid HTML `<input accept>` attribute string.
 * @zh 将 `allowedFileType` 列表（带点扩展名、MIME 类型或 `FileType` 类别名）规范化为合法的 HTML `<input accept>` 字符串。
 */
function toHtmlAcceptValue(allowedFileType: string[]): string {
  const tokens: string[] = [];
  const seen = new Set<string>();
  for (const raw of allowedFileType) {
    if (typeof raw !== 'string') {
      continue;
    }
    const normalized = raw.trim().toLowerCase();
    if (!normalized) {
      continue;
    }
    const mapped = MIME_CLASS_ACCEPT_MAP[normalized]
      ?? (normalized.startsWith('.') || normalized.includes('/') ? normalized : `.${normalized}`);
    for (const part of mapped.split(',')) {
      if (part && !seen.has(part)) {
        seen.add(part);
        tokens.push(part);
      }
    }
  }
  return tokens.join(',');
}

/**
 * Unified matcher supporting dotted extensions (`.png`), MIME types (`image/*`, `application/pdf`),
 * `FileType.getMimeClass` categories (`image`, `pdf`, `doc`, ...), and bare extensions (`png`).
 * @zh 统一的文件类型匹配函数，同时兼容带点扩展名（`.png`）、MIME 类型（`image/*`）、`FileType` 类别名（`image`/`pdf`）及无点扩展名。
 */
function isFileAllowedByType(file: FileLikeObject | File | undefined, allowedFileType?: string[]): boolean {
  if (!allowedFileType || allowedFileType.length === 0 || !file) {
    return true;
  }
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  const fileLike = file instanceof FileLikeObject ? file : new FileLikeObject(file);
  const mimeClass = FileType.getMimeClass(fileLike).toLowerCase();

  return allowedFileType.some((raw) => {
    if (typeof raw !== 'string') {
      return false;
    }
    const entry = raw.trim().toLowerCase();
    if (!entry) {
      return false;
    }
    if (entry.startsWith('.')) {
      return ext !== '' && ext === entry;
    }
    if (entry.includes('/')) {
      if (entry.endsWith('/*')) {
        const prefix = entry.slice(0, -1);
        return mime.startsWith(prefix) || (!mime && mimeClass === entry.slice(0, -2));
      }
      return mime === entry;
    }
    return mimeClass === entry || (ext !== '' && ext === `.${entry}`);
  });
}

/**
 * Angular dependency-injection token `IMAGE_FILE_PROCESSOR` for providing image file processor.
 * @zh Angular 依赖注入令牌 `IMAGE_FILE_PROCESSOR`，用于提供与注入图像文件处理器。
 */
export const IMAGE_FILE_PROCESSOR = new InjectionToken<ImageFileProcessor>('ImageFileProcessor');

/**
 * Attach to a native `<input type="file">` to queue selected files into a {@link FileUploader},
 * with optional client-side image resizing/processing via `imageSelected`.
 * @zh 附加到原生 `<input type="file">` 上，将选中的文件加入 {@link FileUploader} 队列，
 * 并通过 `imageSelected` 提供可选的客户端图片缩放/处理结果。
 */
@Directive({ selector: '[duiFileSelect]', standalone: false })
export class FileSelectDirective implements OnChanges, OnDestroy {
  /**
   * The uploader instance that selected files are queued into.
   * @zh 选中的文件会被加入到该上传器实例的队列中。
   */
  @Input() public uploader: FileUploader;

  /**
   * Output event emitter `onFileSelected` (`EventEmitter<File | File[] | FileList>`) firing when on file selected occurs.
   * @zh 文件选择完成后发出。
   * @zh 文件选择完成后发出。
   */
  @Output() public onFileSelected: EventEmitter<File[] | FileList | File> = new EventEmitter<File[] | FileList | File>();

  /**
   * Emits per-selected-image results (data URL, optional resize, or error) once processed.
   * @zh 每张被选中的图片处理完成后发出结果（data URL、可选的缩放结果，或错误）。
   */
  @Output() imageSelected = new EventEmitter<ImageResult>();


  /**
   * Property `element` (`ElementRef<any>`) storing element.
   * @zh 属性 `element`（类型：`ElementRef<any>`），用于存储或配置元素。
   */
  protected element: ElementRef;

  /**
   * Property `_multiple` (`boolean`) storing multiple (default: `false`).
   * @zh 属性 `_multiple`（类型：`boolean`），用于存储或配置多个（默认值：`false`）。
   */
  private _multiple: boolean = false;

  /**
   * Input setter `multiple` updating multiple.
   * @zh 是否允许一次选择多个文件。
   * @zh 是否允许一次选择多个文件。
   */
  @Input('multiple')
  set multiple(multiple: boolean) {
    this._multiple = coerceBooleanProperty(multiple);
  }

  /**
   * Host-bound getter `multipleBinding` (`string`) computing multiple binding.
   * @zh 内部使用，绑定宿主的原生 `multiple` 属性。
   * @zh 内部使用，绑定宿主的原生 `multiple` 属性。
   */
  @HostBinding('attr.multiple')
  get multipleBinding(): string {
    return this._multiple ? '' : undefined;
  }

  /**
   * Property `createdObjectUrls` (`Set<string>`) storing object URLs created for image previews so they can be revoked.
   * @zh 属性 `createdObjectUrls`（类型：`Set<string>`），记录为图片预览创建的 ObjectURL，以便在重新选择或销毁时释放。
   */
  private createdObjectUrls: Set<string> = new Set<string>();

  /**
   * The native `accept` attribute value, derived from the uploader's `allowedFileType` option.
   * @zh 原生 `accept` 属性值，根据上传器的 `allowedFileType` 选项推导得出。
   */
  @HostBinding('attr.accept')
  get accept(): string {
    const options = this.getOptions();
    if (options?.allowedFileType?.length) {
      const acceptValue = toHtmlAcceptValue(options.allowedFileType);
      return acceptValue || undefined;
    } else {
      return undefined;
    }
  }

  /**
   * Creates an instance of `FileSelectDirective` and initializes its dependencies and internal state.
   * @zh 创建 `FileSelectDirective` 实例，并初始化其依赖项与内部状态。
   * @param element - Injected or initial element (`ElementRef<any>`) / 注入或传入的元素（`ElementRef<any>`）
   * @param model - Injected or initial model (`NgModel`) / 注入或传入的模型（`NgModel`）
   * @param imageFileProcessors - Injected or initial image file processors (`ImageFileProcessor[]`) / 注入或传入的图像文件Processors（`ImageFileProcessor[]`）
   */
  public constructor(element: ElementRef,
    @Optional() @Host() private model: NgModel,
    @Optional() @Inject(IMAGE_FILE_PROCESSOR) private imageFileProcessors: ImageFileProcessor[]) {
    this.element = element;
    this.imageFileProcessors = imageFileProcessors || [];
  }

  /**
   * Angular lifecycle hook invoked when data-bound input properties change.
   * @zh Angular 生命周期钩子：当数据绑定的输入属性发生变更时调用。
   */
  ngOnChanges(): void {
    const options = this.uploader?.options;
    if (!options) {
      return;
    }
    if (options.allowedFileType) {
      options.allowedFileType = options.allowedFileType.map(ext => ext.toLowerCase());
    }
  }

  /**
   * Angular lifecycle hook invoked before the directive is destroyed; revokes any created preview ObjectURLs.
   * @zh Angular 生命周期钩子：指令销毁前释放已创建的预览 ObjectURL。
   */
  ngOnDestroy(): void {
    this.revokeCreatedObjectUrls();
  }

  /**
   * Revokes all tracked preview ObjectURLs created by previous file selections.
   * @zh 释放之前文件选择中创建并追踪的全部预览 ObjectURL。
   */
  private revokeCreatedObjectUrls(): void {
    if (!this.createdObjectUrls || this.createdObjectUrls.size === 0) {
      return;
    }
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      for (const objectUrl of this.createdObjectUrls) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore revoke errors on invalid/already-revoked URLs
        }
      }
    }
    this.createdObjectUrls.clear();
  }

  /**
   * @hidden Handles the native `change` event: queues selected files into `uploader` and emits
   * `onFileSelected`/`imageSelected` results.
   * @zh 内部使用，处理原生 `change` 事件：将选中的文件加入 `uploader` 队列，
   * 并发出 `onFileSelected`/`imageSelected` 结果。
   */
  @HostListener('change', ['$event'])
  async readFiles(event) {
    const fileList: FileList = this.element.nativeElement.files;
    const files: File[] = fileList ? Array.from(fileList) : [];
    const options = this.getOptions();
    const filters = this.getFilters();
    const allowedTypes = options?.allowedFileType;
    // 先发 onFileSelected 再入队,uploader 可以不绑(b8c5e5c 复核)。
    // iotos 的 file-input 就只用 duiFileSelect + (onFileSelected),没有 [uploader]:
    // b8c5e5c 把 this.uploader.addToQueue 挪到 emit 前面,uploader 为空时这里先抛
    // TypeError,onFileSelected 永远不发,选了文件界面上什么都不发生。
    if (files.length > 0) {
      const value: File[] | FileList | File = this._multiple ? (files.length > 1 ? fileList : files[0]) : files[0];
      this.model ? this.model.update.emit(value) : this.onFileSelected.emit(value);
    }
    this.uploader?.addToQueue(files, options, filters);
    if (this.isEmptyAfterSelection()) {
      this.element.nativeElement.value = '';
    }
    // 仅在有 (imageSelected) 订阅者时才执行预览与图片读取/缩放，避免无条件泄漏 ObjectURL 与堆内存暴涨。
    if (!this.imageSelected?.observed) {
      return;
    }
    this.revokeCreatedObjectUrls();
    const shouldResize = hasExplicitResizeOptions(options?.resize);
    const processors = this.imageFileProcessors || [];
    for (const file of files) {
      if (allowedTypes && allowedTypes.length > 0 && !isFileAllowedByType(file, allowedTypes)) {
        this.imageSelected.emit({
          file,
          url: '',
          error: new Error('Extension Not Allowed')
        });
        continue;
      }
      if (!isImageFile(file)) {
        continue;
      }
      const objectUrl = (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function')
        ? URL.createObjectURL(file)
        : '';
      if (objectUrl) {
        if (!this.createdObjectUrls) {
          this.createdObjectUrls = new Set<string>();
        }
        this.createdObjectUrls.add(objectUrl);
      }
      const result: ImageResult = {
        file,
        url: objectUrl
      };
      try {
        result.dataURL = await fileToDataURL(file);
        for (const processor of processors) {
          result.dataURL = await processor.process(result.dataURL);
        }
        if (shouldResize) {
          result.resized = await this.resize(result.dataURL, options?.resize);
        }
      } catch (e) {
        result.error = e;
        if (objectUrl && this.createdObjectUrls?.has(objectUrl)) {
          if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
            URL.revokeObjectURL(objectUrl);
          }
          this.createdObjectUrls.delete(objectUrl);
          result.url = '';
        }
      }
      this.imageSelected.emit(result);
    }
  }

  /**
   * Executes `resize` to handle resize.
   * @zh 执行 `resize`，用于调整尺寸。
   * @param dataURL - data url parameter (`string`) / 数据链接地址参数（`string`）
   * @param options - options parameter (`ResizeOptions`) / 配置选项参数（`ResizeOptions`）
   * @returns Result of type `Promise<{ dataURL: string; type: string; }>` / 类型为 `Promise<{ dataURL: string; type: string; }>` 的返回值
   */
  private async resize(dataURL: string, options: ResizeOptions): Promise<{ dataURL: string, type: string }> {
    if (!hasExplicitResizeOptions(options)) return null;
    const resisedDataUrl = await resizeImage(dataURL, options);
    return {
      dataURL: resisedDataUrl,
      type: getImageTypeFromDataUrl(resisedDataUrl)
    };
  }

  /**
   * Returns the uploader's current options, used when queuing selected files.
   * @zh 返回上传器当前的选项，用于加入选中的文件时使用。
   */
  public getOptions() {
    return this.uploader ? this.uploader.options : undefined;
  }

  /**
   * Returns the filter functions applied when queuing selected files, bridging `allowedFileType`
   * so both dotted extensions (e.g. `.png`) and MIME classes (e.g. `image`) work consistently.
   * @zh 返回加入选中的文件时应用的过滤函数，兼容 `allowedFileType` 的带点扩展名与 MIME 类别名格式。
   */
  public getFilters(): FilterFunction[] | string | undefined {
    const options = this.uploader?.options;
    if (!options?.filters || !options.allowedFileType?.length) {
      return undefined;
    }
    const defaultFilterFn = this.uploader._fileTypeFilter;
    let adapted = false;
    const filters = options.filters.map((filter) => {
      if (filter.name === 'fileType' && filter.fn === defaultFilterFn) {
        adapted = true;
        return {
          name: filter.name,
          fn: (item?: FileLikeObject, filterOptions?: FileUploaderOptions) =>
            isFileAllowedByType(item, filterOptions?.allowedFileType ?? options.allowedFileType)
        };
      }
      return filter;
    });
    return adapted ? filters : undefined;
  }

  /**
   * Whether the native `<input>` value should be cleared after selection (when `multiple` is set).
   * @zh 选择完成后是否应清空原生 `<input>` 的值（当设置了 `multiple` 时）。
   */
  public isEmptyAfterSelection(): boolean {
    return !!this.element.nativeElement.attributes.multiple;
  }
}
