import { Button } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createBrandTheme } from './brand-tokens';
import { GdsProvider } from './GdsProvider';

describe('a role-built theme under GdsProvider (#756)', () => {
  it('injects its variables and labels the filled button with the measured foreground', () => {
    const { mantineTheme, cssVariables } = createBrandTheme({ roles: { primary: '#facc15', page: '#ffffff', text: '#171717' } });
    render(<GdsProvider theme={mantineTheme}><Button>Buy</Button></GdsProvider>);
    for (const name of ['--gds-action-fill-fg', '--gds-radius-card', '--gds-space-md']) {
      expect(document.documentElement.style.getPropertyValue(name), name).toBe(cssVariables[name]);
    }
    expect(screen.getByRole('button', { name: 'Buy' }).style.getPropertyValue('--button-color')).toBe('var(--gds-action-fill-fg)');
  });
});
