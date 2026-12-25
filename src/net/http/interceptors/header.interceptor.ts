/**
 * @fileoverview Module `src/net/http/interceptors/header.interceptor.ts` providing header interceptor definitions and implementation.
 * @zh 模块文件 `src/net/http/interceptors/header.interceptor.ts`，提供表头拦截器相关的定义与实现。
 */

import { Injectable } from "@angular/core";
import {
  HttpEvent,
  HttpRequest,
  HttpHandler,
  HttpInterceptor
} from "@angular/common/http";
import { Observable } from "rxjs";

/**
 * HTTP methods that do not carry a request entity body.
 * @zh 不携带请求体的 HTTP 方法集合。
 */
const BODY_LESS_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Checks whether the request body is a URL-encoded form payload (`a=1&b=2` or `URLSearchParams`)
 * that lacks an automatic `application/x-www-form-urlencoded` header from Angular `HttpClient`.
 * @zh 判断请求体是否为表单编码字符串或 `URLSearchParams`。
 * @param body - body parameter (`unknown`) / 请求体参数（`unknown`）
 * @returns Result of type `boolean` / 类型为 `boolean` 的返回值
 */
function isFormEncodedBody(body: unknown): boolean {
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
    return true;
  }
  if (typeof body !== 'string') {
    return false;
  }
  const trimmed = body.trim();
  if (!trimmed || trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('<')) {
    return false;
  }
  return trimmed.includes('=');
}

/**
 * Injectable Angular service `HeaderInterceptor` managing header interceptor state and operations in `src/net/http/interceptors`.
 * @zh 可注入的 Angular 服务 `HeaderInterceptor`，管理 `src/net/http/interceptors` 中的表头拦截器状态与业务操作。
 */
@Injectable({
  providedIn: 'root'
})
export class HeaderInterceptor implements HttpInterceptor {
  /**
   * Executes `intercept` to handle intercept.
   * @zh 执行 `intercept`，用于拦截。
   * @param req - req parameter (`HttpRequest<unknown>`) / 请求参数（`HttpRequest<unknown>`）
   * @param next - next parameter (`HttpHandler`) / 下一个参数（`HttpHandler`）
   * @returns Result of type `Observable<HttpEvent<unknown>>` / 类型为 `Observable<HttpEvent<unknown>>` 的返回值
   */
  intercept(
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    const method = req.method.toUpperCase();
    if (method === 'POST' || BODY_LESS_METHODS.has(method)) {
      return next.handle(req);
    }
    if (req.headers.has('Content-Type')) {
      return next.handle(req);
    }
    if (!isFormEncodedBody(req.body)) {
      return next.handle(req);
    }
    const modified = req.clone({ setHeaders: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    return next.handle(modified);
  }
}
