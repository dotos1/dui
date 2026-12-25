/**
 * @fileoverview Regression tests for PrintDirective and PrintService XSS sanitization & input reset (W5B1-D3 / T3_ts_dui-S07-01 & S07-02).
 * @zh PrintDirective 与 PrintService 的 DOM XSS 净化及输入重置回归测试（W5B1-D3 / T3_ts_dui-S07-01 & S07-02）。
 */

import { PrintDirective } from './print.directive';
import { PrintService } from './print.service';

describe('PrintDirective & PrintService (W5B1-D3 / T3_ts_dui-S07-01 & S07-02)', () => {
  describe('T3_ts_dui-S07-01: PrintDirective', () => {
    let section: HTMLDivElement;

    beforeEach(() => {
      section = document.createElement('div');
      section.id = 'print-section-d3';
      section.innerHTML = '<p>Invoice #42</p>';
      document.body.appendChild(section);
    });

    afterEach(() => {
      section.remove();
    });

    it('blocks </style> breakout, dangerous stylesheet schemes, attribute injection, and duplicate accumulation', () => {
      const directive = new PrintDirective();
      directive.printSectionId = 'print-section-d3';
      directive.printTitle = '<b>Title</b>';

      // Assign printStyle twice to verify reset (no accumulation) and XSS neutralization
      directive.printStyle = { '.old': { color: 'blue' } };
      directive.printStyle = {
        '.a': { color: 'red}</style><script>window.__xss1=1</script>' },
        '.b': { content: '<"/style><script>window.__xss2=1</script>' }
      };

      const styleMarkup = directive.returnStyleValues();
      expect(styleMarkup).not.toContain('.old');
      expect(styleMarkup).not.toContain('</style><script>');
      // Only the single outer closing </style> tag may exist at the end
      expect(styleMarkup.match(/<\/style>/gi)?.length).toBe(1);

      // Assign comma-separated styleSheetFile twice to verify reset and URL/attr sanitization
      directive.styleSheetFile = 'old1.css,old2.css';
      directive.styleSheetFile = [
        'javascript:alert(1)',
        'data:text/css,body{}',
        '//evil.example/a.css',
        'assets/print.css"><script>window.__xss3=1</script>',
        'https://example.com/theme.css?a=1&b=2'
      ].join(',');

      let writtenHtml = '';
      const fakeDoc = jasmine.createSpyObj<Document>('Document', ['open', 'write', 'close']);
      fakeDoc.write.and.callFake((html: string) => {
        writtenHtml = html;
      });
      const fakePopup = jasmine.createSpyObj<Window>('Window', ['focus'], { document: fakeDoc });
      spyOn(window, 'open').and.returnValue(fakePopup);

      directive.print();

      expect(writtenHtml).not.toContain('old1.css');
      expect(writtenHtml).not.toContain('old2.css');
      expect(writtenHtml).not.toContain('javascript:');
      expect(writtenHtml).not.toContain('data:text/css');
      expect(writtenHtml).not.toContain('//evil.example');

      // Parse written HTML into an inert document and verify ONLY the single defer print trigger script exists
      const parsed = new DOMParser().parseFromString(writtenHtml, 'text/html');
      const scripts = Array.from(parsed.querySelectorAll('script'));
      expect(scripts.length).toBe(1);
      expect(scripts[0].hasAttribute('defer')).toBe(true);
      expect(parsed.head.querySelectorAll('script').length).toBe(0);

      // Legitimate https stylesheet link is preserved with escaped query string
      const links = Array.from(parsed.head.querySelectorAll('link[rel="stylesheet"]'));
      expect(links.some((l) => l.getAttribute('href') === 'https://example.com/theme.css?a=1&b=2')).toBe(true);
    });

    it('prints legitimate styles, relative stylesheets, and section HTML normally', () => {
      const directive = new PrintDirective();
      directive.printSectionId = 'print-section-d3';
      directive.printTitle = 'Monthly Report';
      directive.printStyle = { '.report': { color: 'black', margin: '0' } };
      directive.styleSheetFile = '/assets/print.css, ./extra.css';

      let writtenHtml = '';
      const fakeDoc = jasmine.createSpyObj<Document>('Document', ['open', 'write', 'close']);
      fakeDoc.write.and.callFake((html: string) => {
        writtenHtml = html;
      });
      const fakePopup = jasmine.createSpyObj<Window>('Window', ['focus'], { document: fakeDoc });
      spyOn(window, 'open').and.returnValue(fakePopup);

      directive.print();

      const parsed = new DOMParser().parseFromString(writtenHtml, 'text/html');
      expect(parsed.title).toBe('Monthly Report');
      expect(parsed.head.querySelectorAll('link[rel="stylesheet"]').length).toBe(2);
      expect(parsed.head.querySelector('style')?.textContent).toContain('.report');
      expect(parsed.body.textContent).toContain('Invoice #42');
    });
  });

  describe('T3_ts_dui-S07-02: PrintService', () => {
    it('blocks XSS via printCSS, printStyle, and string printHTML while preserving legitimate head/body content', () => {
      const service = new PrintService();
      service.popTitle = '<script>x</script>Report';
      service.printCSS = [
        'javascript:alert(1)',
        'vbscript:msgbox(1)',
        'data:text/css,body{}',
        '//evil.example/evil.css',
        'assets/ok.css"><script>alert(2)</script>',
        'https://cdn.example.com/print.css?v=1&k=2'
      ];
      service.printStyle = 'body { color: #333; }</style><script>alert(3)</script>';
      service.printHTML = '<p>Safe Report</p><img src="x" onerror="alert(4)"><script>alert(5)</script>';

      const docHtml = `${service['getHead']()}${service['getBody']()}`;
      const parsed = new DOMParser().parseFromString(docHtml, 'text/html');

      expect(parsed.querySelectorAll('script').length).toBe(0);
      expect(parsed.title).toBe('<script>x</script>Report');

      const links = Array.from(parsed.head.querySelectorAll('link[rel="stylesheet"]'));
      expect(links.some((l) => (l.getAttribute('href') || '').includes('javascript:'))).toBe(false);
      expect(links.some((l) => (l.getAttribute('href') || '').includes('vbscript:'))).toBe(false);
      expect(links.some((l) => (l.getAttribute('href') || '').includes('data:'))).toBe(false);
      expect(links.some((l) => l.getAttribute('href') === 'https://cdn.example.com/print.css?v=1&k=2')).toBe(true);

      const img = parsed.body.querySelector('img');
      expect(img?.getAttribute('onerror')).toBeNull();
      expect(parsed.body.textContent).toContain('Safe Report');
    });

    it('preserves existing HTMLElement printHTML (including HTMLIFrameElement used by report callers)', () => {
      const service = new PrintService();
      const iframe = document.createElement('iframe');
      iframe.setAttribute('src', '/report/123');
      service.printHTML = iframe;
      service.printCSS = ['/assets/report.css'];
      service.printStyle = 'body { margin: 0; }';

      const parsed = new DOMParser().parseFromString(`${service['getHead']()}${service['getBody']()}`, 'text/html');

      expect(parsed.head.querySelector('link')?.getAttribute('href')).toBe('/assets/report.css');
      expect(parsed.head.querySelector('style')?.textContent).toBe('body { margin: 0; }');
      expect(parsed.body.querySelector('iframe')?.getAttribute('src')).toBe('/report/123');
    });
  });
});
