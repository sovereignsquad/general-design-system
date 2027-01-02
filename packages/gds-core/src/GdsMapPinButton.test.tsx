import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GdsMapPinButton } from './GdsMapPinBadge';

const pin = { accent: 'ocean', icon: 'Location', label: 'Pool' } as const;
const stack = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-gds-badge-stack]')!;

describe('GdsMapPinButton (issue 1188)', () => {
  it('is one button with one name, and reports a press', () => {
    const onClick = vi.fn();
    render(<MantineProvider><GdsMapPinButton {...pin} onClick={onClick} /></MantineProvider>);
    const button = screen.getByRole('button', { name: 'Pool' });
    expect(screen.queryByRole('img')).toBeNull();
    expect(button).not.toHaveAttribute('aria-pressed');
    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows a pressed pin as selected, and lets state win', () => {
    const pressed = render(<MantineProvider><GdsMapPinButton {...pin} pressed onClick={() => undefined} /></MantineProvider>);
    expect(screen.getByRole('button', { pressed: true })).toBeInTheDocument();
    expect(stack(pressed.container).style.transform).toContain('scale');
    pressed.unmount();
    const own = render(<MantineProvider><GdsMapPinButton {...pin} pressed state="idle" onClick={() => undefined} /></MantineProvider>);
    expect(stack(own.container).style.transform).toBe('');
  });
});
