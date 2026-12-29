import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { TextInput } from '@mantine/core';
import { de } from '@sovereignsquad/gds-core';
import { renderWithGds } from '../../../test-utils/render';
import { AdminCrudForm, AdminFormActions, AdminTextInput, AdminTextarea } from './AdminForms';

function renderForm(onSubmit: (event: unknown) => void) {
  return renderWithGds(
    <AdminCrudForm
      title="OAuth client"
      onSubmit={(event) => { event.preventDefault(); onSubmit(event); }}
      actions={{ submitAction: { action: 'save' }, cancelAction: { action: 'cancel' } }}
    >
      <TextInput label="Client name" name="name" required defaultValue="" />
    </AdminCrudForm>,
  );
}

describe('admin text fields', () => {
  it('show the required marker only when required', () => {
    const { container } = renderWithGds(
      <>
        <AdminTextInput name="client" label="Client name" value="" required />
        <AdminTextarea name="uris" label="Addresses" value="" required />
        <AdminTextInput name="site" label="Homepage" value="" />
      </>,
    );
    const marked = [...container.querySelectorAll('label')].filter((label) => label.querySelector('[data-gds-required-marker]')).map((label) => label.textContent?.replace('\u00a0', ' '));
    expect(marked).toEqual(['Client name *', 'Addresses *']);
    expect(screen.getByRole('textbox', { name: 'Client name' })).toBeRequired();
  });
});

describe('AdminCrudForm submit (#1103)', () => {
  it('renders a named form whose primary action is the submit button', () => {
    const { container } = renderForm(vi.fn());
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    expect(form!.getAttribute('aria-label')).toBe('OAuth client');
    const buttons = [...form!.querySelectorAll('button')];
    expect(buttons.filter((button) => button.getAttribute('type') === 'submit')).toHaveLength(1);
    expect(buttons.filter((button) => button.getAttribute('type') !== 'submit').every((button) => button.getAttribute('type') === 'button')).toBe(true);
  });

  it('does not submit while a required field is empty, and submits once it is filled', () => {
    const onSubmit = vi.fn();
    const { container } = renderForm(onSubmit);
    const form = container.querySelector('form')!;
    const input = screen.getByLabelText(/Client name/) as HTMLInputElement;
    expect(form.checkValidity()).toBe(false);
    fireEvent.change(input, { target: { value: 'Narimato' } });
    expect(form.checkValidity()).toBe(true);
    fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('renders no form element without onSubmit, and the primary stays a plain button', () => {
    const { container } = renderWithGds(
      <AdminCrudForm actions={{ submitAction: { action: 'save' } }}><span>fields</span></AdminCrudForm>,
    );
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('button')!.getAttribute('type')).toBe('button');
  });
});

describe('AdminFormActions state labels (#1103)', () => {
  it('come from GDS messages in the active locale', () => {
    const messages = de as Record<string, string>;
    const dirty = renderWithGds(<AdminFormActions dirty />, { locale: 'de', messages });
    expect(screen.getByText(messages['gds.adminForm.unsavedChanges']!)).toBeTruthy();
    dirty.unmount();
    renderWithGds(<AdminFormActions submitting />, { locale: 'de', messages });
    expect(screen.getByText(messages['gds.adminForm.saving']!)).toBeTruthy();
    expect(screen.queryByText('Saving')).toBeNull();
  });
});
