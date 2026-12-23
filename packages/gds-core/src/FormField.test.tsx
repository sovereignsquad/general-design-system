import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Anchor, MantineProvider, Slider, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { findHtmlNestingViolations } from '../../../test-utils/html-validity';
import { renderWithGds } from '../../../test-utils/render';
import { AuthShell } from './AuthShell';
import { FormField } from './FormField';

afterEach(() => vi.restoreAllMocks());

describe('AuthShell markup (#763)', () => {
  it('accepts block content in description, helper and footer', () => {
    const errors = vi.spyOn(console, 'error');
    const { container } = renderWithGds(
      <AuthShell
        title="Sign in"
        description={<Text size="sm">Description</Text>}
        helper={<Text size="sm">Helper</Text>}
        footer={<Text size="sm">New? <Anchor href="/join">Create</Anchor></Text>}
      >
        <div>form</div>
      </AuthShell>,
    );
    expect(findHtmlNestingViolations(container)).toEqual([]);
    expect(errors.mock.calls.filter((call) => /cannot be a descendant|cannot contain a nested/.test(call.join(' ')))).toEqual([]);
  });
});

describe('FormField markup (#763)', () => {
  it('binds a label element holding only the label text to the control', async () => {
    const { container } = renderWithGds(
      <FormField label="Wallet" description="Help" error="Bad">
        <TextInput />
      </FormField>,
    );
    const input = screen.getByRole('textbox');
    expect(container.querySelectorAll('label div, label p')).toHaveLength(0);
    expect(container.querySelector('label')).toHaveAttribute('for', input.id);
    expect(container.querySelector('label')?.textContent).toBe('Wallet');
    expect(screen.getByLabelText('Wallet')).toBe(input);
    expect(input).toHaveAccessibleName('Wallet');
    expect(findHtmlNestingViolations(container)).toEqual([]);
    await userEvent.click(screen.getByText('Wallet'));
    expect(input).toHaveFocus();
  });

  it('reuses the control id', () => {
    const { container } = renderWithGds(<FormField label="Name"><input id="own" /></FormField>);
    expect(container.querySelector('label')).toHaveAttribute('for', 'own');
  });

  it('names a group when the child is a composite', () => {
    const { container } = renderWithGds(
      <FormField label="Wallet">
        <Stack>
          <Anchor href="#t">toggle</Anchor>
          <Textarea aria-label="Address" />
          <Text>0x0</Text>
        </Stack>
      </FormField>,
    );
    expect(screen.getByRole('group', { name: 'Wallet' })).toBeInTheDocument();
    expect(container.querySelector('label')).toBeNull();
    expect(findHtmlNestingViolations(container)).toEqual([]);
  });

  it('names a group when the control does not take the id', () => {
    renderWithGds(<FormField label="Level"><Slider aria-label="Level" /></FormField>);
    expect(screen.getByRole('group', { name: 'Level' })).toBeInTheDocument();
  });

  it('names a group for several children', () => {
    renderWithGds(
      <FormField label="Range">
        <input aria-label="From" />
        <input aria-label="To" />
      </FormField>,
    );
    expect(screen.getByRole('group', { name: 'Range' })).toBeInTheDocument();
  });

  it('renders a composite as a group on the server', () => {
    const html = renderToString(
      <MantineProvider>
        <FormField label="Wallet"><Stack><input /></Stack></FormField>
      </MantineProvider>,
    );
    expect(html).toContain('role="group"');
    expect(html).not.toContain('<label');
  });

  it('warns once when the control repeats the label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    renderWithGds(<FormField label="Name"><TextInput label="Name" /></FormField>);
    renderWithGds(<FormField label="Name"><TextInput label="Name" /></FormField>);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
