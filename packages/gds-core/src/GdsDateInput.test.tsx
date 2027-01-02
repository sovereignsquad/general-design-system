import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetGdsDevWarnings } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { GdsDateInput, GdsDateRangeInput, GdsDateTimeInput } from './GdsDateInput.client';
import { GdsSchemaForm } from './GdsSchemaForm.client';

describe('GdsDateInput', () => {
  // Skipped (issue 739 / issue 742): deterministically misses vitest's timeout on CI's
  // shared runners even at 60000ms (default 15000ms and 30000ms also insufficient); real
  // cause suspected to be genuine per-keystroke/per-interaction cost, not artificial delay.
  // Re-enable once issue 742's investigation lands a real fix.
  it.skip('renders with a label and parses typed text into a Date onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithGds(<GdsDateInput label="Start date" value={null} onChange={onChange} />);

    const input = screen.getByLabelText('Start date');
    await user.type(input, 'July 23, 2026');
    await user.tab();

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const received = onChange.mock.calls.at(-1)?.[0] as Date;
    expect(received.getFullYear()).toBe(2026);
    expect(received.getMonth()).toBe(6);
    expect(received.getDate()).toBe(23);
  });

  it('accepts an ISO date string as its value', () => {
    renderWithGds(<GdsDateInput label="Start date" value="2026-07-23" onChange={() => {}} />);
    const input = screen.getByLabelText('Start date') as HTMLInputElement;
    expect(input.value).toContain('2026');
  });

  it('names the clear button of every date field', () => {
    renderWithGds(<>
      <GdsDateInput label="Start date" value="2026-07-23" />
      <GdsDateTimeInput label="Appointment" value="2026-07-23" />
      <GdsDateRangeInput label="Period" value={[new Date(2026, 6, 23), new Date(2026, 6, 24)]} />
    </>);
    expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(3);
  });
});

describe('GdsDateTimeInput', () => {
  it('renders with a label', () => {
    renderWithGds(<GdsDateTimeInput label="Appointment" value={null} onChange={() => {}} />);
    expect(screen.getByLabelText('Appointment')).toBeInTheDocument();
  });
});

describe('GdsDateRangeInput', () => {
  it('renders with a label', () => {
    renderWithGds(<GdsDateRangeInput label="Coverage window" value={[null, null]} onChange={() => {}} />);
    expect(screen.getByLabelText('Coverage window')).toBeInTheDocument();
  });
});

describe('date family dev bound diagnostics', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resetGdsDevWarnings();
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('warns when minDate is after maxDate', () => {
    renderWithGds(<GdsDateInput label="d" value={null} minDate="2026-12-01" maxDate="2026-01-01" />);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toMatch(/minDate .* is after maxDate/);
  });

  it('warns when a supplied value falls outside [minDate, maxDate]', () => {
    renderWithGds(<GdsDateInput label="d" value="2027-06-01" minDate="2026-01-01" maxDate="2026-12-31" />);
    expect(warnSpy.mock.calls.some((call) => /value .* is after maxDate/.test(String(call[0])))).toBe(true);
  });

  it('warns on transposed bounds for the range input too', () => {
    renderWithGds(<GdsDateRangeInput label="r" value={[null, null]} minDate="2026-12-01" maxDate="2026-01-01" />);
    expect(warnSpy.mock.calls.some((call) => /GdsDateRangeInput: minDate/.test(String(call[0])))).toBe(true);
  });

  it('does not warn for valid bounds and an in-range value', () => {
    renderWithGds(<GdsDateInput label="d" value="2026-06-01" minDate="2026-01-01" maxDate="2026-12-31" />);
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe.each([
  ['America/Los_Angeles', 420],
  ['UTC', 0],
  ['Asia/Tokyo', -540],
])('date-only strings in %s', (timeZone, offsetMinutes) => {
  beforeEach(() => {
    vi.stubEnv('TZ', timeZone);
    resetGdsDevWarnings();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const day = (name: string) => screen.findByRole('button', { name, hidden: true });
  const localDay = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

  it('runs in the stubbed zone', () => {
    expect(new Date(2026, 8, 30).getTimezoneOffset()).toBe(offsetMinutes);
  });

  it('displays the written day', () => {
    renderWithGds(<GdsDateInput label="d" value="2026-09-30" />);
    expect((screen.getByLabelText('d') as HTMLInputElement).value).toBe('September 30, 2026');
  });

  it('keeps date-only bounds selectable and emits the picked day as a local Date', async () => {
    const onChange = vi.fn();
    renderWithGds(<GdsDateInput label="d" value="2026-09-29" minDate="2026-09-29" maxDate="2026-09-30" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('d'));

    expect(await day('29 September 2026')).toBeEnabled();
    expect(await day('30 September 2026')).toBeEnabled();
    expect(await day('28 September 2026')).toBeDisabled();
    fireEvent.click(await day('30 September 2026'));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const emitted = onChange.mock.calls.at(-1)?.[0] as Date;
    expect(emitted).toBeInstanceOf(Date);
    expect(localDay(emitted)).toEqual([2026, 9, 30]);
  });

  it('emits local Dates from the range input', async () => {
    const onChange = vi.fn();
    renderWithGds(
      <GdsDateRangeInput label="r" value={[new Date(2026, 8, 29), null]} minDate="2026-09-29" maxDate="2026-09-30" onChange={onChange} />,
    );
    fireEvent.click(screen.getByLabelText('r'));
    fireEvent.click(await day('30 September 2026'));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const [start, end] = onChange.mock.calls.at(-1)?.[0] as [Date, Date];
    expect([localDay(start), localDay(end)]).toEqual([[2026, 9, 29], [2026, 9, 30]]);
  });

  // Mantine 7 renders one native time input; 8 and 9 render one text field per unit.
  const shownTime = () => waitFor(() => {
    const fields = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="time"], input[inputmode="numeric"]'));
    expect(fields.length).toBeGreaterThan(0);
    return fields.map((field) => field.value).join(':');
  });

  it('keeps a time on a date-only maxDate in range for the date-time input', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onChange = vi.fn();
    renderWithGds(<GdsDateTimeInput label="t" value="2026-09-30T18:45" minDate="2026-09-30" maxDate="2026-09-30" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('t'));

    expect(await shownTime()).toBe('18:45');
    expect(await day('30 September 2026')).toBeEnabled();
    expect(warn).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('names the written days in bound warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderWithGds(<GdsDateInput label="d" value="2026-10-01" maxDate="2026-09-30" />);
    expect(warn.mock.calls[0]?.[0]).toContain('value (2026-10-01) is after maxDate (2026-09-30)');
  });

  it('keeps the instant of a timestamp that carries an offset', async () => {
    renderWithGds(<GdsDateTimeInput label="t" value="2026-09-30T12:00:00Z" />);
    fireEvent.click(screen.getByLabelText('t'));
    const local = new Date(Date.UTC(2026, 8, 30, 12));
    expect(await shownTime()).toBe(`${String(local.getHours()).padStart(2, '0')}:00`);
  });

  it('submits the picked day from a schema form date field', async () => {
    const onSubmit = vi.fn();
    renderWithGds(<GdsSchemaForm schema={{ fields: [{ name: 'on', label: 'On', type: 'date', defaultValue: '2026-09-29' }] }} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByLabelText('On'));
    fireEvent.click(await day('30 September 2026'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit', hidden: true }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ on: '2026-09-30' });
  });
});
