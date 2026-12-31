import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runGdsContrastGate, type GdsPlaywrightLikePage } from './index';

const page = { url: () => '/demo', evaluate: async (fn: (arg: unknown) => unknown, arg: unknown) => fn(arg) } as unknown as GdsPlaywrightLikePage;
const gate = (html: string) => {
  document.body.innerHTML = html;
  return runGdsContrastGate(page, { route: '/demo' });
};
const button = (style: string, attributes = '') => `<button class="mantine-Button-root" style="${style}" ${attributes}>Save</button>`;

describe('runGdsContrastGate', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 100, height: 40 } as DOMRect);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('passes an unfilled button that is readable on what is behind it', async () => {
    const result = await gate(`<div style="background-color: rgb(17, 24, 39)">${button('color: rgb(255, 255, 255); background-color: transparent')}</div>`);
    expect(result).toMatchObject({ status: 'pass', measured: 1, unmeasured: 0, findings: [] });
  });

  it('fails an unfilled button that is not', async () => {
    const result = await gate(`<div style="background-color: rgb(255, 255, 255)">${button('color: rgb(250, 176, 5); background-color: transparent')}</div>`);
    expect(result.status).toBe('failure');
    expect(result.findings[0]).toMatchObject({ selector: 'button.mantine-Button-root ("Save")', message: 'Text contrast is 1.86:1, below the 4.5:1 contrast gate.' });
  });

  it('fails a filled button with an unreadable label', async () => {
    expect((await gate(button('color: rgb(255, 255, 255); background-color: rgb(6, 182, 212)'))).status).toBe('failure');
  });

  it('measures a translucent fill over its surface', async () => {
    const tinted = 'color: rgb(20, 20, 20); background-color: rgba(0, 0, 0, 0.1)';
    expect((await gate(`<div style="background-color: rgb(255, 255, 255)">${button(tinted)}</div>`)).status).toBe('pass');
    expect((await gate(`<div style="background-color: rgb(0, 0, 0)">${button(tinted)}</div>`)).status).toBe('failure');
  });

  it('asks 3:1 of large text and nothing of a disabled control', async () => {
    const grey = 'color: rgb(130, 130, 130); background-color: rgb(255, 255, 255)';
    expect((await gate(button(`${grey}; font-size: 24px`))).status).toBe('pass');
    expect((await gate(button(`${grey}; font-size: 16px`))).status).toBe('failure');
    expect((await gate(button(grey, 'disabled'))).measured).toBe(0);
  });

  it('counts a button over a gradient as unmeasured', async () => {
    const result = await gate(`<div style="background-image: linear-gradient(red, blue)">${button('color: rgb(0, 0, 0); background-color: transparent')}</div>`);
    expect(result).toMatchObject({ status: 'pass', measured: 0, unmeasured: 1 });
  });
});
