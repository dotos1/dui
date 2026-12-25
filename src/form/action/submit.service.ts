/**
 * @fileoverview Module `src/form/action/submit.service.ts` providing submit service definitions and implementation.
 * @zh 模块文件 `src/form/action/submit.service.ts`，提供提交服务相关的定义与实现。
 */

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs/operators';
import { FormAction } from './action.service';
import { LoadingService } from '@dotos1/dui/common/loading';

/**
 * Injectable Angular service `Submit` managing submit state and operations in `src/form/action`.
 * @zh 可注入的 Angular 服务 `Submit`，管理 `src/form/action` 中的提交状态与业务操作。
 */
@Injectable()
export class Submit extends FormAction {

  /**
   * Property `failureType` (`any`) storing failure type.
   * @zh 属性 `failureType`（类型：`any`），用于存储或配置failure类型。
   */
  declare failureType;

  /**
   * Property `type` (`string`) storing type (default: `'submit'`).
   * @zh 属性 `type`（类型：`string`），用于存储或配置类型（默认值：`'submit'`）。
   */
  public override type = 'submit';

  /**
   * Creates an instance of `Submit` and initializes its dependencies and internal state.
   * @zh 创建 `Submit` 实例，并初始化其依赖项与内部状态。
   * @param http - Injected or initial http (`HttpClient`) / 注入或传入的HTTP（`HttpClient`）
   * @param loadingService - Injected or initial loading service (`LoadingService`) / 注入或传入的加载中服务（`LoadingService`）
   */
  constructor(protected override http: HttpClient,
    public override loadingService: LoadingService) {
    super(http,loadingService);
  }

  /**
   * Executes `createInstance` to create an isolated per-request `Submit` instance.
   * @zh 执行 `createInstance`，用于创建独立的单次请求 `Submit` 动作实例。
   * @returns Result of type `FormAction` / 类型为 `FormAction` 的返回值
   */
  protected override createInstance(): FormAction {
    return new Submit(this.http, this.loadingService);
  }

  /**
   * Executes `run` to handle run.
   * @zh 执行 `run`，用于运行。
   * @returns Result of type `Promise<unknown>` / 类型为 `Promise<unknown>` 的返回值
   */
  public override run(): Promise<unknown> {
    this.registerLoading();
    return new Promise((resolve, reject) => {
      let settled = false;
      const settleResolve = (value: unknown): void => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };
      const settleReject = (reason: unknown): void => {
        if (!settled) {
          settled = true;
          reject(reason);
        }
      };

      try {
        this.http.post(this.getUrl(), this.form.getValues(), {
          headers: this.options ? this.options.headers : undefined,
          params: this.getParams(),
          responseType: 'json',
        }).pipe(
          finalize(() => {
            this.resolveLoading();
            if (!settled) {
              const emptyErr = new Error('Empty submit response');
              try {
                this.failure(emptyErr);
              } finally {
                settleReject(emptyErr);
              }
            }
          }),
        ).subscribe({
          next: (val: unknown) => {
            try {
              const record = val && typeof val === 'object' ? (val as Record<string, unknown>) : null;
              if (val === true || (record && record['success'])) {
                this.success(val);
                settleResolve(val);
              } else if (record && ('success' in record || 'errors' in record)) {
                this.success(val);
                settleReject(val);
              } else {
                this.failure(val);
                settleReject(val);
              }
            } catch (err) {
              this.resolveLoading();
              settleReject(err);
            }
          },
          error: (error: unknown) => {
            try {
              this.failure(error);
            } finally {
              settleReject(error);
            }
          },
        });
      } catch (err) {
        try {
          this.failure(err);
        } finally {
          settleReject(err);
        }
      }
    });
  }

  /**
   * Executes `success` to handle success.
   * @zh 执行 `success`，用于成功。
   * @param result - result parameter (`any`) / 结果参数（`any`）
   */
  public override success(result) {
    this.result = result;
    this.resolveLoading();
    if (result === true || (result && result.success)) {
      if (this.form && typeof this.form.afterAction === 'function') {
        this.form.afterAction(this, result, true);
      }
      return;
    }
    if (result && result.errors && this.form && typeof this.form.markInvalid === 'function') {
      this.form.markInvalid(result.errors);
    }
    this.failureType = FormAction.SERVER_INVALID;
    if (this.form && typeof this.form.afterAction === 'function') {
      this.form.afterAction(this, result, false);
    }
  }
}
