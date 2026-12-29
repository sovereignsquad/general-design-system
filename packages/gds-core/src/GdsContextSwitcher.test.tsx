import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { GdsContextSwitcher, type GdsContextSwitcherItem } from './GdsContextSwitcher.client';
import { OverlayManagerProvider } from './OverlayManager.client';

const items: GdsContextSwitcherItem[] = [
  { id: 'a', label: 'North', secondary: '3 members' },
  { id: 'b', label: 'South', unread: true },
  { id: 'c', label: 'West' },
];

describe('GdsContextSwitcher (#1197)', () => {
  it('rail: marks the current entry, shows the second line and the unread text, and selects', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithGds(<GdsContextSwitcher presentation="rail" items={items} value="a" onChange={onChange} />);
    expect(screen.getByRole('navigation', { name: 'Switch context' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /North/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('3 members')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /South.*Unread/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /West/ }));
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('rail: is one tab stop, and arrows, Home and End move between entries', async () => {
    const user = userEvent.setup();
    renderWithGds(<GdsContextSwitcher presentation="rail" items={items} value="b" onChange={() => {}} />);
    const entry = (name: RegExp) => screen.getByRole('button', { name });
    await user.tab();
    expect(entry(/South/)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(entry(/West/)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(entry(/North/)).toHaveFocus();
    await user.keyboard('{ArrowUp}{Home}{End}');
    expect(entry(/West/)).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('button: names the current context, opens the sheet and closes it on selection', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithGds(
      <OverlayManagerProvider>
        <GdsContextSwitcher presentation="button" items={items} value="a" onChange={onChange} />
      </OverlayManagerProvider>,
    );
    const trigger = screen.getByRole('button', { name: 'Switch context: North' });
    expect(trigger).toHaveAccessibleDescription('Unread');
    await user.click(trigger);
    await user.click(await screen.findByRole('button', { name: /South/ }));
    expect(onChange).toHaveBeenCalledWith('b');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows a count with what it counts, and no mark beside it', () => {
    renderWithGds(
      <GdsContextSwitcher
        presentation="rail"
        items={[{ id: 'a', label: 'North', count: 0 }, { id: 'b', label: 'South', count: 120, countLabel: 'new messages', unread: true }]}
        value="a"
        onChange={() => {}}
      />,
    );
    const south = screen.getByRole('button', { name: /South/ });
    expect(south).toHaveAccessibleName(/99\+ new messages.*Unread/);
    expect(south.querySelector('[data-gds-context-unread]')).toBeNull();
    expect(screen.getByRole('button', { name: 'North' })).toBeInTheDocument();
  });

  it('shows the footer in the rail and closes the sheet from it', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithGds(<GdsContextSwitcher presentation="rail" items={items} value="a" onChange={() => {}} footer={<button type="button">Add</button>} />);
    expect(screen.getByRole('navigation')).not.toContainElement(screen.getByRole('button', { name: 'Add' }));
    unmount();
    renderWithGds(
      <OverlayManagerProvider>
        <GdsContextSwitcher presentation="button" items={items} value="a" onChange={() => {}} footer={(close) => <button type="button" onClick={close}>Add</button>} />
      </OverlayManagerProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Switch context: North' }));
    await user.click(await screen.findByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('puts the prefix before the current context, also in the name of the button', () => {
    renderWithGds(<GdsContextSwitcher presentation="button" items={items} value="a" onChange={() => {}} prefix="Harbour school /" />);
    const trigger = screen.getByRole('button', { name: 'Switch context: Harbour school / North' });
    expect(trigger.querySelector('[data-gds-context-prefix]')).toHaveTextContent('Harbour school /');
    expect(trigger.querySelector('[data-gds-context-name]')).toHaveTextContent('North');
  });
});
