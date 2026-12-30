/**
 * Turns `<br>` tags in a plain-text message into newlines; no other markup is interpreted.
 * @zh 提示文字按纯文本显示，业务代码里常用 `<br>` 分行：换成换行符，其它标签照原文显示、不解析。
 * @param message - Message text / 提示文字
 * @returns Message with newlines / 换成换行符后的文字
 */
export function brToNewline<T>(message: T): T | string {
  return typeof message === 'string' ? message.replace(/<br\s*\/?>/gi, '\n') : message;
}
