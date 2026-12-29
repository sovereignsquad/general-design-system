import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Anchor, MantineProvider, Slider, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { findHtmlNestingViolations } from '../../../test-utils/html-validity';
import axe from 'axe-core';
import { renderWithGds } from '../../../test-utils/render';
import { AuthShell } from './AuthShell';
import { FormField } from './FormField';
import { GdsSchemaForm } from './GdsSchemaForm.client';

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

describe('FormField required marker', () => {
  it('follows the control and stays out of the accessible name', async () => {
    const { container } = renderWithGds(<FormField label="Client name"><TextInput required /></FormField>);
    const input = screen.getByRole('textbox', { name: 'Client name' });
    expect(input).toBeRequired();
    expect(container.querySelector('label [data-gds-required-marker]')).toHaveTextContent('*');
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it('can be set or removed on the field, and is absent on an optional control', () => {
    const marker = (node: React.ReactElement) => {
      const { container, unmount } = renderWithGds(node);
      const found = Boolean(container.querySelector('[data-gds-required-marker]'));
      unmount();
      return found;
    };
    expect(marker(<FormField label="Name"><TextInput /></FormField>)).toBe(false);
    expect(marker(<FormField label="Name" required><TextInput /></FormField>)).toBe(true);
    expect(marker(<FormField label="Name (required)" required={false}><TextInput required /></FormField>)).toBe(false);
  });
});

describe('FormField description and error wiring (#753)', () => {
  const field = (error?: string) => (
    <FormField label="Email" description="Work address" error={error}>
      <TextInput />
    </FormField>
  );

  it('describes the control and marks it invalid only while there is an error', () => {
    const { rerender } = renderWithGds(field('Required'));
    const input = screen.getByRole('textbox');
    expect(input).toHaveAccessibleName('Email');
    expect(input).toHaveAccessibleDescription('Work address Required');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    rerender(field());
    expect(input).toHaveAccessibleDescription('Work address');
    expect(input).not.toHaveAttribute('aria-invalid', 'true');

    rerender(field('Required'));
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it.each([
    ['a Mantine input', <TextInput key="m" aria-describedby="hint" />],
    ['a native input', <input key="n" aria-describedby="hint" />],
  ])('keeps a consumer aria-describedby on %s', (_name, control) => {
    renderWithGds(
      <>
        <span id="hint">Hint</span>
        <FormField label="Email" error="Required">{control}</FormField>
      </>,
    );
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Hint Required');
  });

  it('clears the invalid state of a native input', () => {
    const view = (error?: string) => <FormField label="Name" error={error}><input /></FormField>;
    const { rerender } = renderWithGds(view('Required'));
    rerender(view());
    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
  });

  it('uses the id of a description or error element', () => {
    renderWithGds(
      <FormField label="Name" description={<Text id="own-help">Help</Text>} error={<Text id="own-error">Bad</Text>}>
        <input aria-describedby="own-help own-error" />
      </FormField>,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-describedby', 'own-help own-error');
  });

  it('describes a native control in server markup', () => {
    const html = renderToString(
      <MantineProvider>
        <FormField label="Name" error="Required"><input /></FormField>
      </MantineProvider>,
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby=');
  });

  it('describes the group and its only form control for a composite', () => {
    renderWithGds(
      <FormField label="Wallet" error="Required">
        <Stack><Anchor href="#t">toggle</Anchor><Textarea aria-label="Address" /></Stack>
      </FormField>,
    );
    expect(screen.getByRole('group', { name: 'Wallet' })).toHaveAccessibleDescription('Required');
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Required');
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('has no axe violations in the error state', async () => {
    const { container } = renderWithGds(field('Required'));
    const results = await axe.run(container, { rules: { region: { enabled: false }, 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });
});

describe('FormField in GdsSchemaForm', () => {
  it('describes an invalid field with its error', async () => {
    const { container } = renderWithGds(
      <GdsSchemaForm
        schema={{ id: 'f', fields: [{ name: 'name', label: 'Name', type: 'text', required: true, description: 'Public' }] }}
        onSubmit={() => undefined}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'name-description name-error');
    expect(input).toHaveAccessibleDescription('Public Name is required.');
    expect(container.querySelectorAll('#name-error')).toHaveLength(1);
  });

  it('labels each repeated row control separately', () => {
    renderWithGds(
      <GdsSchemaForm
        schema={{ id: 'f', fields: [{ name: 'people', label: 'People', type: 'repeatable', minRows: 2, fields: [{ name: 'who', label: 'Who', type: 'text' }] }] }}
        onSubmit={() => undefined}
      />,
    );
    const ids = screen.getAllByRole('textbox').map((input) => input.id);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('FormField unwires a control it no longer describes (#753)', () => {
  const view = (first: string, second: string | null) => (
    <FormField label="Wallet" error="Required">
      <Stack>
        <input aria-label="A" aria-describedby="hint" type={first} />
        {second ? <input aria-label="B" type={second} /> : null}
      </Stack>
    </FormField>
  );
  const expectUntouched = (input: Element) => {
    expect(input).toHaveAttribute('aria-describedby', 'hint');
    expect(input).not.toHaveAttribute('aria-invalid');
  };

  it('when the group gains a second input', () => {
    const { rerender } = renderWithGds(view('text', null));
    const a = screen.getByRole('textbox', { name: 'A' });
    expect(a).toHaveAttribute('aria-invalid', 'true');
    rerender(view('text', 'text'));
    expectUntouched(a);
  });

  it('when another input becomes the only one', () => {
    const { container, rerender } = renderWithGds(view('text', 'hidden'));
    const [a, b] = Array.from(container.querySelectorAll('input'));
    rerender(view('hidden', 'text'));
    expectUntouched(a);
    expect(b).toHaveAttribute('aria-invalid', 'true');
    expect(b.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('when the field unmounts', () => {
    const { unmount } = renderWithGds(view('text', null));
    const a = screen.getByRole('textbox', { name: 'A' });
    unmount();
    expectUntouched(a);
  });

  it('keeps ids the input already carried', () => {
    const tree = (two: boolean) => (
      <FormField label="Wallet" error={<Text id="own-error">Bad</Text>}>
        <Stack>
          <input aria-label="A" aria-describedby="own-error" />
          {two ? <input aria-label="B" /> : null}
        </Stack>
      </FormField>
    );
    const { rerender } = renderWithGds(tree(false));
    rerender(tree(true));
    expect(screen.getByRole('textbox', { name: 'A' })).toHaveAttribute('aria-describedby', 'own-error');
  });
});
