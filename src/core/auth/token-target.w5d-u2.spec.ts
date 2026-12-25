/**
 * @fileoverview Regression tests for isTrustedTokenTarget HTTPS-to-HTTP protocol downgrade protection (W5D-U2 / T3_ts_dui-S10-04).
 * @zh isTrustedTokenTarget 防护 HTTPS 页面向明文 HTTP 目标协议降级泄露 Bearer Token 的回归测试（W5D-U2 / T3_ts_dui-S10-04）。
 */

import { isTrustedTokenTarget } from './token-target';

describe('isTrustedTokenTarget protocol downgrade guard (W5D-U2 / T3_ts_dui-S10-04)', () => {
  const httpsBase = 'https://app.dotos.com/dashboard';
  const httpBase = 'http://dev.dotos.local:4200/dashboard';

  it('allows same-origin HTTPS, HTTPS same-host different port, and HTTPS configured extraHosts', () => {
    expect(isTrustedTokenTarget('/api/users', httpsBase)).toBe(true);
    expect(isTrustedTokenTarget('https://app.dotos.com/api/users', httpsBase)).toBe(true);
    expect(isTrustedTokenTarget('https://app.dotos.com:8443/api/users', httpsBase)).toBe(true);
    expect(isTrustedTokenTarget('https://auth.dotos.com/admin/users', httpsBase, ['auth.dotos.com'])).toBe(true);
    expect(isTrustedTokenTarget('https://AUTH.DOTOS.COM:443/userinfo', httpsBase, ['auth.dotos.com'])).toBe(true);
  });

  it('blocks HTTPS-to-HTTP protocol downgrade on same host, same host different port, and configured extraHosts', () => {
    expect(isTrustedTokenTarget('http://app.dotos.com/api/users', httpsBase)).toBe(false);
    expect(isTrustedTokenTarget('http://app.dotos.com:8000/api/users', httpsBase)).toBe(false);
    expect(isTrustedTokenTarget('http://auth.dotos.com/admin/users', httpsBase, ['auth.dotos.com'])).toBe(false);
    expect(isTrustedTokenTarget('http://auth.dotos.com:8080/admin/users', httpsBase, ['auth.dotos.com'])).toBe(false);
  });

  it('permits loopback HTTP exceptions for local dev while still rejecting untrusted loopback from remote HTTPS pages', () => {
    // Local HTTPS dev page talking to same-host loopback HTTP backend
    expect(isTrustedTokenTarget('http://localhost:8000/api/x', 'https://localhost:4200/')).toBe(true);
    expect(isTrustedTokenTarget('http://127.0.0.1:8000/api/x', 'https://127.0.0.1:4200/')).toBe(true);
    expect(isTrustedTokenTarget('http://[::1]:8000/api/x', 'https://[::1]:4200/')).toBe(true);

    // Remote HTTPS page must NEVER blindly trust loopback when not in extraHosts
    expect(isTrustedTokenTarget('http://localhost:8000/steal', httpsBase)).toBe(false);
    expect(isTrustedTokenTarget('http://127.0.0.1:8000/steal', httpsBase)).toBe(false);
  });

  it('keeps HTTP-to-HTTP same-host/extraHosts and HTTP-to-HTTPS upgrade working, and blocks non-http(s) / untrusted hosts', () => {
    expect(isTrustedTokenTarget('http://dev.dotos.local:8000/api/x', httpBase)).toBe(true);
    expect(isTrustedTokenTarget('https://auth.dotos.com/userinfo', httpBase, ['auth.dotos.com'])).toBe(true);
    expect(isTrustedTokenTarget('http://auth.dotos.com/userinfo', httpBase, ['auth.dotos.com'])).toBe(true);

    expect(isTrustedTokenTarget('//evil.dotos.com/steal', httpsBase, ['auth.dotos.com'])).toBe(false);
    expect(isTrustedTokenTarget('https://evil.dotos.com/steal', httpsBase, ['auth.dotos.com'])).toBe(false);
    expect(isTrustedTokenTarget('javascript:alert(1)', httpsBase)).toBe(false);
    expect(isTrustedTokenTarget('ftp://app.dotos.com/file', httpsBase)).toBe(false);
  });
});
