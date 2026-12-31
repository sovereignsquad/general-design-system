import { describe, expect, it } from 'vitest';

import {
  checkBuiltCss,
  checkCommandOutput,
  checkFontFiles,
  checkStylesheetOrder,
  checkUmbrellaStylesheet,
  consumerManifest,
  pnpmWorkspaceYaml,
} from './lib/umbrella-consumer.mjs';

const css = `[data-gds-viewport-gated=sm]{display:none}.mantine-focus-auto{outline:0}
@media (forced-colors:active){a{color:LinkText}}@media (prefers-reduced-motion:reduce){a{transition:none}}`;

describe('umbrella stylesheet checks', () => {
  it('accepts one import of the gds-theme sheet and rejects added rules', () => {
    expect(checkUmbrellaStylesheet('styles.css', "@import '@sovereignsquad/gds-theme/styles.css';\n")).toEqual([]);
    expect(checkUmbrellaStylesheet('styles.css', "@import '@sovereignsquad/gds-theme/styles.css';\na{}\n")).toHaveLength(1);
    expect(checkUmbrellaStylesheet('dates.css', "@import '@sovereignsquad/gds-theme/styles.css';\n")).toHaveLength(1);
  });

  it('names each rule a built stylesheet lacks', () => {
    expect(checkBuiltCss(css, 'build')).toEqual([]);
    expect(checkBuiltCss('', 'build')).toHaveLength(4);
    expect(checkBuiltCss(css, 'build', [[/\.m_abc\b/, 'the dates selector']])).toEqual(['build: the built CSS lacks the dates selector.']);
  });

  it('requires a built file for every font a page declares', () => {
    const face = (family, url) => `@font-face{font-family:${family};src:url(${url}) format("woff2")}`;
    const built = (url) => url === '/assets/inter-1a.woff2';
    expect(checkFontFiles([face('Inter', '/assets/inter-1a.woff2')], built, 'build', ['Inter'])).toEqual([]);
    expect(checkFontFiles([face('"Inter"', 'data:font/woff2;base64,AA')], built, 'build', ['Inter'])).toEqual([]);
    expect(checkFontFiles([face('Inter', './fonts/files/inter.woff2')], built, 'build', ['Inter'])[0]).toContain('no file for 1 font');
    expect(checkFontFiles(['a{}'], built, 'build', ['Inter'])).toEqual(['build: no linked stylesheet declares a file of Inter.']);
  });

  it('requires the GDS rules after the Mantine rules', () => {
    const [gds, mantine] = ['[data-gds-viewport-gated=sm]{a:b}', '.mantine-focus-auto{a:b}'];
    expect(checkStylesheetOrder([mantine, gds], 'build')).toEqual([]);
    expect(checkStylesheetOrder([gds + mantine], 'build')).toHaveLength(1);
    expect(checkStylesheetOrder([gds], 'build')).toHaveLength(1);
  });

  it('reports install warnings', () => {
    expect(checkCommandOutput('Done in 1s', 'pnpm install')).toEqual([]);
    expect(checkCommandOutput(' WARN  deprecated x@1', 'pnpm install')[0]).toContain('deprecated x@1');
    expect(checkCommandOutput('npm warn deprecated y@1', 'npm install')[0]).toContain('y@1');
    expect(checkCommandOutput('⚠ Invalid next.config.mjs options detected', 'next build')[0]).toContain('Invalid');
  });

  it('writes an isolated, unhoisted consumer with tarball overrides', () => {
    const tarballs = { '@sovereignsquad/gds-core': 'file:/tmp/core.tgz' };
    expect(consumerManifest({ a: '1' }, tarballs).overrides).toEqual(tarballs);
    expect(consumerManifest({ a: '1' })).not.toHaveProperty('overrides');
    const yaml = pnpmWorkspaceYaml(tarballs);
    expect(yaml).toContain('nodeLinker: isolated');
    expect(yaml).toContain('hoist: false');
    expect(yaml).toContain("'@sovereignsquad/gds-core': 'file:/tmp/core.tgz'");
  });
});
