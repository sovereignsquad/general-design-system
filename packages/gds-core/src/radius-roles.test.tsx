import { describe, expect, it } from 'vitest';
import { ActionIcon, Avatar, CloseButton, MantineProvider } from '@mantine/core';
import { render } from '@testing-library/react';
import { gdsTheme } from '@sovereignsquad/gds-theme';
import { GdsNotificationBell } from './GdsNotificationBell';
import { MetricCard } from './MetricCard';
import { EditorialHero } from './EditorialHero';

const rootStyle = (ui: React.ReactElement, selector: string) => {
  const { container } = render(<MantineProvider theme={gdsTheme}>{ui}</MantineProvider>);
  return container.querySelector(selector)?.getAttribute('style') ?? '';
};

describe('corner shape follows the theme radius roles (#1184)', () => {
  it('gives Avatar, ActionIcon and CloseButton their role by default', () => {
    expect(rootStyle(<Avatar />, '.mantine-Avatar-root')).toContain('--avatar-radius: var(--gds-radius-avatar)');
    expect(rootStyle(<ActionIcon aria-label="a" />, '.mantine-ActionIcon-root')).toContain('--ai-radius: var(--gds-radius-button)');
    expect(rootStyle(<CloseButton aria-label="c" />, '.mantine-CloseButton-root')).toContain('--cb-radius: var(--gds-radius-button)');
  });

  it('leaves package components on the role of their surface', () => {
    expect(rootStyle(<GdsNotificationBell onClick={() => {}} />, '.mantine-ActionIcon-root')).toContain('--ai-radius: var(--gds-radius-button)');
    expect(rootStyle(<MetricCard label="Revenue" value="1" />, '.mantine-Card-root')).toContain('--paper-radius: var(--gds-radius-card)');
  });

  it('gives hero actions the button role, as link and as button', () => {
    const { container } = render(
      <MantineProvider theme={gdsTheme}>
        <EditorialHero title="Title" actions={[{ id: 'a', label: 'Link', href: '/x' }, { id: 'b', label: 'Press', onClick: () => {} }]} />
      </MantineProvider>,
    );
    const controls = [...container.querySelectorAll<HTMLElement>('a, button')];
    expect(controls).toHaveLength(2);
    for (const control of controls) expect(control.getAttribute('style')).toContain('--button-radius: var(--gds-radius-button)');
  });
});
