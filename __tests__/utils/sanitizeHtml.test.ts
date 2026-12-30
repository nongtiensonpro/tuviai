/** @jest-environment jsdom */
import { sanitizeAiHtml } from '../../src/utils/sanitizeHtml';

describe('sanitizeAiHtml', () => {
  it('keeps safe interactive formatting for AI responses', () => {
    const input = `
      <details class="ai-interactive-details" open>
        <summary class="ai-interactive-summary">Xem thêm</summary>
        <div class="ai-interactive-content">
          <p>Nội dung <strong>quan trọng</strong>.</p>
          <table class="ai-table"><tbody><tr><td>Mệnh</td><td>Tốt</td></tr></tbody></table>
          <svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="none" stroke="currentColor"></circle></svg>
        </div>
      </details>
    `;

    const output = sanitizeAiHtml(input);

    expect(output).toContain('<details');
    expect(output).toContain('<summary');
    expect(output).toContain('<table');
    expect(output).toContain('<svg');
    expect(output).toContain('<circle');
    expect(output).toContain('Nội dung');
  });

  it('removes scripts, event handlers, styles and unsafe links', () => {
    const input = `
      <p onclick="alert(1)" style="color:red">Đoạn văn</p>
      <script>alert('xss')</script>
      <img src=x onerror="alert(2)">
      <a href="javascript:alert(3)">bấm</a>
      <svg><path d="M0 0" onload="alert(4)"></path></svg>
    `;

    const output = sanitizeAiHtml(input);

    expect(output).not.toContain('<script');
    expect(output).not.toContain('alert(');
    expect(output).not.toContain('onclick');
    expect(output).not.toContain('onerror');
    expect(output).not.toContain('onload');
    expect(output).not.toContain('style=');
    expect(output).not.toContain('href');
    expect(output).not.toContain('<img');
    expect(output).not.toContain('<a');
    expect(output).toContain('Đoạn văn');
    expect(output).toContain('<svg');
    expect(output).toContain('<path');
  });

  it('returns an empty string for empty input', () => {
    expect(sanitizeAiHtml('')).toBe('');
  });
});
