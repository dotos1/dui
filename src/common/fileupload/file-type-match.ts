/**
 * @fileoverview File-type matching shared by the uploader queue filter and the file-select directive.
 * @zh 文件类型匹配：上传队列过滤与文件选择指令共用一份，避免两边对 `allowedFileType` 理解不同。
 */

import { FileLikeObject } from './file-like-object';
import { FileType } from './file-type';

/**
 * Extensions that name the same format; allowing one allows the others.
 * @zh 同一种格式的不同扩展名写法，允许其中一个即允许另外的（现有配置只写了 `.JPG`，手机照片常是 `.jpeg`）。
 */
export const EXTENSION_ALIASES: Readonly<Record<string, string>> = {
  '.jpeg': '.jpg', '.jpe': '.jpg', '.jfif': '.jpg', '.tiff': '.tif', '.htm': '.html',
};

/**
 * Normalizes an extension to its canonical spelling.
 * @zh 把扩展名归一到统一写法。
 */
function canonicalExtension(ext: string): string {
  return EXTENSION_ALIASES[ext] ?? ext;
}

/**
 * Extracts a lowercase extension with leading dot (e.g. `.png`), or `''` if none exists.
 * @zh 提取带前导点号的小写扩展名（如 `.png`），无扩展名时返回 `''`。
 */
export function getFileExtension(name: string | undefined): string {
  if (!name) {
    return '';
  }
  const dotIdx = name.lastIndexOf('.');
  return dotIdx > 0 && dotIdx < name.length - 1 ? name.slice(dotIdx).toLowerCase() : '';
}

/**
 * Unified matcher supporting dotted extensions (`.png`), MIME types (`image/*`, `application/pdf`),
 * `FileType.getMimeClass` categories (`image`, `pdf`, `doc`, ...), and bare extensions (`png`).
 * @zh 统一的文件类型匹配函数，同时兼容带点扩展名（`.png`）、MIME 类型（`image/*`）、`FileType` 类别名（`image`/`pdf`）及无点扩展名。
 */
export function isFileAllowedByType(file: FileLikeObject | File | undefined, allowedFileType?: string[]): boolean {
  if (!allowedFileType || allowedFileType.length === 0 || !file) {
    return true;
  }
  const ext = canonicalExtension(getFileExtension(file.name));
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
      return ext !== '' && ext === canonicalExtension(entry);
    }
    if (entry.includes('/')) {
      if (entry.endsWith('/*')) {
        const prefix = entry.slice(0, -1);
        return mime.startsWith(prefix) || (!mime && mimeClass === entry.slice(0, -2));
      }
      return mime === entry;
    }
    return mimeClass === entry || (ext !== '' && ext === canonicalExtension(`.${entry}`));
  });
}
