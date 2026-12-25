/**
 * @fileoverview Regression tests for sanitize-dom protocol, namespace prefix, SVG animation, and dangerous tag guards (T3_ts_dui-S01-01).
 * @zh sanitize-dom 协议、命名空间前缀、SVG 动画标签与危险标签防护回归测试（T3_ts_dui-S01-01）。
 */

import { isScriptUrl, parseSanitizedSvg, sanitizeDomTree, sanitizeHtmlString } from './sanitize-dom';

describe('sanitize-dom security hardening (T3_ts_dui-S01-01)', () => {
  describe('isScriptUrl', () => {
    it('blocks javascript:, vbscript:, and executable data: URIs including obfuscated whitespace', () => {
      expect(isScriptUrl('javascript:alert(1)')).toBe(true);
      expect(isScriptUrl('  java\tscript:alert(1)')).toBe(true);
      expect(isScriptUrl('vbscript:msgbox(1)')).toBe(true);
      expect(isScriptUrl('data:text/html,<script>alert(1)</script>')).toBe(true);
      expect(isScriptUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==')).toBe(true);
      expect(isScriptUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBe(true);
      expect(isScriptUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(true);
      expect(isScriptUrl('data:application/xhtml+xml,<html/>')).toBe(true);
      expect(isScriptUrl('data:text/javascript,alert(1)')).toBe(true);
    });

    it('allows legitimate http/https/relative/hash URLs and safe raster image data URIs', () => {
      expect(isScriptUrl('https://example.com/page')).toBe(false);
      expect(isScriptUrl('/assets/icon.svg')).toBe(false);
      expect(isScriptUrl('#icon-home')).toBe(false);
      expect(isScriptUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(false);
      expect(isScriptUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(false);
      expect(isScriptUrl('data:image/webp;base64,UklGR')).toBe(false);
      // 不会当文档 / 脚本执行的 data 地址：下载链接、音视频、PDF、Office
      expect(isScriptUrl('data:text/csv;charset=utf-8,a%2Cb')).toBe(false);
      expect(isScriptUrl('data:application/pdf;base64,JVBERi0=')).toBe(false);
      expect(isScriptUrl('data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,UEsD')).toBe(false);
      expect(isScriptUrl('data:audio/mp3;base64,SUQz')).toBe(false);
      expect(isScriptUrl(null)).toBe(false);
      expect(isScriptUrl(undefined)).toBe(false);
    });
  });

  describe('sanitizeHtmlString', () => {
    it('strips forbidden dangerous tags (base, meta, frame, frameset, script, iframe) and non-stylesheet links', () => {
      const input = [
        '<base href="https://evil.example/">',
        '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
        '<link rel="import" href="https://evil.example/a.html"><link rel="stylesheet" href="javascript:alert(1)">',
        '<link rel="stylesheet" href="/assets/print.css">',
        '<frameset><frame src="https://evil.example/f"></frameset>',
        '<script>alert(1)</script>',
        '<iframe src="https://evil.example/"></iframe>',
        '<p class="ok">Safe content</p>',
      ].join('');
      const output = sanitizeHtmlString(input);
      const doc = new DOMParser().parseFromString(output, 'text/html');
      expect(doc.querySelector('base, meta, link[rel="import"], frame, frameset, script, iframe')).toBeNull();
      expect(Array.from(doc.querySelectorAll('link')).map((l) => l.getAttribute('href'))).toEqual([null, '/assets/print.css']);
      expect(doc.querySelector('p.ok')?.textContent).toBe('Safe content');
    });

    it('strips executable data: URIs, srcset script URLs, srcdoc, and event handlers while preserving safe HTML & styles', () => {
      const input = [
        '<a href="data:text/html,<script>alert(1)</script>" onclick="alert(1)">bad</a>',
        '<img src="data:text/html,<svg onload=alert(1)>" srcset="data:image/png;base64,iVBORw0KGgo= 1x, /b.png 2x">',
        '<img class="ok-img" src="data:image/png;base64,iVBORw0KGgo=" alt="chart">',
        '<style>.df { color: red; }</style>',
        '<div style="color: blue">set onset = 5 ms</div>',
      ].join('');
      const output = sanitizeHtmlString(input);
      const doc = new DOMParser().parseFromString(output, 'text/html');
      const a = doc.querySelector('a')!;
      expect(a.hasAttribute('href')).toBe(false);
      expect(a.hasAttribute('onclick')).toBe(false);
      const imgs = doc.querySelectorAll('img');
      expect(imgs[0].hasAttribute('src')).toBe(false);
      expect(imgs[0].getAttribute('srcset')).toBe('data:image/png;base64,iVBORw0KGgo= 1x, /b.png 2x');
      expect(imgs[1].getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=');
      expect(doc.querySelector('style')?.textContent).toContain('.df');
      expect(doc.querySelector('div')?.textContent).toBe('set onset = 5 ms');
    });

    it('removes SVG animations that rewrite links / events and markup hidden in foreign-namespace titles', () => {
      const input = [
        '<svg xmlns="http://www.w3.org/2000/svg">',
        '<a href="#ok">',
        '<animate attributeName="onclick" to="alert(1)"/>',
        '<set attributeName="x:href" to="javascript:alert(1)"/>',
        '<animate attributeName=" HREF" values="javascript:alert(1)"/>',
        '<title><img src=x onerror=alert(1)></title>',
        '<circle r="4"/>',
        '</a>',
        '</svg>',
      ].join('');
      const output = sanitizeHtmlString(input);
      const doc = new DOMParser().parseFromString(output, 'text/html');
      expect(doc.querySelector('animate, set, title, img')).toBeNull();
      expect(doc.querySelector('circle')).not.toBeNull();
      expect(doc.querySelector('a')?.getAttribute('href')).toBe('#ok');
    });

    it('正常内容不丢：svg 二维码图片、图表悬停提示、加载动画、下载链接', () => {
      const qr = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'><rect width='4' height='4'/></svg>";
      const output = sanitizeHtmlString(
        `<img class="qr" src="${qr}"><a download="a.csv" href="data:text/csv,a%2Cb">导出</a>`
        + '<svg viewBox="0 0 10 10"><title>产量 &lt;5&gt;</title><style>.b{fill:red}</style>'
        + `<image href="${qr}"></image><rect class="b" width="1" height="1">`
        + '<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1s" onbegin="alert(1)"/></rect></svg>',
      );
      const doc = new DOMParser().parseFromString(output, 'text/html');
      expect(doc.querySelector('img.qr')?.getAttribute('src')).toBe(qr);
      expect(doc.querySelector('image')?.getAttribute('href')).toBe(qr);
      expect(doc.querySelector('a')?.getAttribute('href')).toBe('data:text/csv,a%2Cb');
      expect(doc.querySelector('svg title')?.textContent).toBe('产量 <5>');
      expect(doc.querySelector('svg style')?.textContent).toBe('.b{fill:red}');
      const spin = doc.querySelector('animateTransform')!;
      expect(spin.getAttribute('attributeName')).toBe('transform');
      expect(spin.hasAttribute('onbegin')).toBe(false);
    });
  });

  describe('parseSanitizedSvg', () => {
    it('blocks custom XLink namespace prefix href bypasses in XML mode', () => {
      const maliciousSvg =
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="http://www.w3.org/1999/xlink">' +
        '<a x:href="javascript:alert(1)"><rect width="10" height="10"/></a>' +
        '<use x:href="data:image/svg+xml,<svg onload=alert(1)>"/>' +
        '</svg>';
      const svg = parseSanitizedSvg(maliciousSvg);
      expect(svg).not.toBeNull();
      const a = svg!.querySelector('a')!;
      expect(a.getAttribute('x:href')).toBeNull();
      expect(a.getAttributeNS('http://www.w3.org/1999/xlink', 'href')).toBeNull();
      const use = svg!.querySelector('use')!;
      expect(use.getAttribute('x:href')).toBeNull();
      expect(use.getAttributeNS('http://www.w3.org/1999/xlink', 'href')).toBeNull();
    });

    it('preserves safe custom XLink fragment references, paths, and clean styles', () => {
      const safeSvg =
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="http://www.w3.org/1999/xlink">' +
        '<style>.icon { fill: currentColor; }</style>' +
        '<use x:href="#my-symbol" class="icon"/>' +
        '</svg>';
      const svg = parseSanitizedSvg(safeSvg);
      expect(svg).not.toBeNull();
      expect(svg!.querySelector('style')?.textContent).toContain('fill: currentColor');
      const use = svg!.querySelector('use')!;
      expect(use.getAttributeNS('http://www.w3.org/1999/xlink', 'href')).toBe('#my-symbol');
    });

    it('strips template nested forbidden tags recursively', () => {
      const host = document.createElement('div');
      host.innerHTML = '<template><base href="https://evil.example/"><a href="javascript:alert(1)">x</a><span>ok</span></template>';
      sanitizeDomTree(host);
      const tpl = host.querySelector('template') as HTMLTemplateElement;
      expect(tpl.content.querySelector('base')).toBeNull();
      expect(tpl.content.querySelector('a')?.hasAttribute('href')).toBe(false);
      expect(tpl.content.querySelector('span')?.textContent).toBe('ok');
    });
  });
});
