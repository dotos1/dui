/**
 * @fileoverview Regression tests for Wave 5D dui-u3 S11-09: SafeurlPipe strict protocol allowlist, script removal & DOM HTML sanitization.
 * @zh Wave 5D dui-u3 S11-09 回归测试：验证 `SafeurlPipe` 仅放行白名单 URL 协议、移除 `script` 分支、对 `html` 执行真实 DOM 净化并对 `style` 拦截注入载荷。
 */

import { TestBed } from '@angular/core/testing';
import { DomSanitizer, SafeValue } from '@angular/platform-browser';
import { isAllowedSafeUrl, SafeurlPipe } from './safeurl.pipe';

interface SafeValueWrapper {
  changingThisBreaksApplicationSecurity?: string;
}

function unwrapSafeValue(value: SafeValue): string {
  const wrapper: SafeValueWrapper = value;
  return wrapper.changingThisBreaksApplicationSecurity ?? '';
}

describe('SafeurlPipe security guard (W5D dui-u3 S11-09)', () => {
  let pipe: SafeurlPipe;

  beforeEach(() => {
    pipe = new SafeurlPipe(TestBed.inject(DomSanitizer));
  });

  it('positive: url 与 resourceUrl 放行 http/https/相对路径，且在显式 allowBlob=true 时放行合法 blob:', () => {
    const allowed = [
      'https://example.com/path?a=1#hash',
      'http://localhost:8080/api/file',
      '/assets/icon.svg',
      './preview.html',
      '../shared/doc.pdf',
      'images/logo.png',
      '?tab=1',
      '#section-2',
    ];

    for (const candidate of allowed) {
      expect(isAllowedSafeUrl(candidate)).toBe(true);
      expect(unwrapSafeValue(pipe.transform(candidate, 'url'))).toBe(candidate);
      expect(unwrapSafeValue(pipe.transform(candidate, 'resourceUrl'))).toBe(candidate);
    }

    const blobUrl = 'blob:https://example.com/550e8400-e29b-41d4-a716-446655440000';
    expect(unwrapSafeValue(pipe.transform(blobUrl, 'url', true))).toBe(blobUrl);
    expect(unwrapSafeValue(pipe.transform(blobUrl, 'resourceUrl', true))).toBe(blobUrl);
  });

  it('negative: url 与 resourceUrl 拦截 javascript/vbscript/data/file/协议相对及未显式允许的 blob:', () => {
    const blocked = [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'java\tscript:alert(1)',
      ' \njavascript:alert(1)',
      'vbscript:msgbox(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
      '//evil.example.com/xss.js',
      '/\\evil.com/xss',
      '\\/evil.com/xss',
      '\\\\evil.com/xss',
      '\\evil.com/xss',
      'blob:https://example.com/550e8400-e29b-41d4-a716-446655440000',
    ];

    for (const payload of blocked) {
      expect(isAllowedSafeUrl(payload)).toBe(false);
      expect(unwrapSafeValue(pipe.transform(payload, 'url'))).toBe('about:blank');
      expect(unwrapSafeValue(pipe.transform(payload, 'resourceUrl'))).toBe('about:blank');
    }

    // 即使 allowBlob=true 也拒绝畸形 blob:javascript:
    expect(isAllowedSafeUrl('blob:javascript:alert(1)', true)).toBe(false);
    expect(unwrapSafeValue(pipe.transform('blob:javascript:alert(1)', 'url', true))).toBe('about:blank');
  });

  it('negative: 移除 script 分支，传入 script 类型抛出异常', () => {
    expect(() => pipe.transform('alert(1)', 'script')).toThrow('Invalid safe type specified: script');
    expect(() => pipe.transform('x', 'unknown')).toThrow('Invalid safe type specified: unknown');
  });

  it('positive & negative: html 分支执行真实 DOM 净化而非无条件绕过', () => {
    const dirty = '<div class="ok"><p>hello</p><script>alert(1)</script><img src="a.png" onerror="alert(2)"><a href="javascript:alert(3)">link</a><iframe src="https://evil.test"></iframe></div>';
    const cleaned = unwrapSafeValue(pipe.transform(dirty, 'html'));
    const container = document.createElement('div');
    container.innerHTML = cleaned;

    expect(container.querySelector('p')?.textContent).toBe('hello');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('img')?.hasAttribute('onerror')).toBe(false);
    expect(container.querySelector('a')?.hasAttribute('href')).toBe(false);
  });

  it('positive & negative: style 分支放行合法多行与安全内联样式，拦截未闭合 url(/注释、image-set/src 及各类注入绕过', () => {
    expect(unwrapSafeValue(pipe.transform('color: #333; background-image: url(/assets/bg.png)', 'style'))).toBe(
      'color: #333; background-image: url(/assets/bg.png)',
    );

    // 合法多行样式（含 \n 与 \t）应正常放行
    const multilineSafeStyle = 'color: #222;\n\tbackground-image: url("https://example.com/bg.png");\n\tpadding: 8px;';
    expect(unwrapSafeValue(pipe.transform(multilineSafeStyle, 'style'))).toBe(multilineSafeStyle);

    const dangerousStyles = [
      'width: expression(alert(1))',
      'width: expr/*bypass*/ession(alert(1))',
      'color: red; /* unclosed comment',
      'background: url(javascript:alert(1))',
      'background: url(j\\61vascript:alert(1))',
      'background: url(data:text/html,<script>alert(1)</script>)',
      'background: url("data:image/svg+xml,<svg onload=alert(1)>',
      'background: url(//evil.com/x',
      'background: url(/ok.png), url(//evil.com/unclosed',
      'background: image-set("data:image/svg+xml,<svg/>" 1x)',
      'background: -webkit-image-set("data:image/svg+xml,<svg/>" 1x)',
      'background: src("data:image/svg+xml,<svg/>")',
      'background: url(/ok.png); color: red\u0000;',
      '@import url(https://evil.example.com/a.css)',
      'behavior: url(xss.htc)',
    ];

    for (const style of dangerousStyles) {
      expect(unwrapSafeValue(pipe.transform(style, 'style'))).toBe('');
    }
  });
});
