import { describe, expect, it } from 'vitest';
import { STATUS_LABELS } from '../board-labels.config.mjs';
import { bodyFields, desiredColumn, REQUIRED_COLUMNS } from './project-board-map.mjs';

describe('desiredColumn', () => {
  it('maps each status label to its own column', () => {
    const columns = STATUS_LABELS.map((label) => desiredColumn({ state: 'open', labels: [label.name, 'priority: p1'] }));
    expect(columns).toEqual(STATUS_LABELS.map((label) => label.column));
    expect(new Set(columns).size).toBe(STATUS_LABELS.length);
  });

  it('sends closed issues to Done or Declined by close reason', () => {
    expect(desiredColumn({ state: 'closed', stateReason: 'completed', labels: ['status: in progress'] })).toBe('Done');
    expect(desiredColumn({ state: 'closed', stateReason: null, labels: [] })).toBe('Done');
    expect(desiredColumn({ state: 'closed', stateReason: 'not_planned', labels: [] })).toBe('Declined (NEVER)');
    expect(desiredColumn({ state: 'closed', stateReason: 'duplicate', labels: [] })).toBe('Declined (NEVER)');
  });

  it('returns null for an open issue with no status label or several', () => {
    expect(desiredColumn({ state: 'open', labels: ['bug'] })).toBeNull();
    expect(desiredColumn({ state: 'open', labels: ['status: ready', 'status: blocked'] })).toBeNull();
  });

  it('requires every mapped column plus Done and Declined', () => {
    expect(REQUIRED_COLUMNS).toEqual(expect.arrayContaining(['Blocked', 'IDEABANK (SOMEDAY)', 'Done', 'Declined (NEVER)']));
  });
});

describe('bodyFields', () => {
  it('reads HVB and Depends on lines in plain, list and bold form', () => {
    expect(bodyFields('Intro\nHVB: 12\nDepends on: #683, #686\n')).toEqual({ hvb: 12, dependency: '#683, #686' });
    expect(bodyFields('- **HVB:** 3.5\n* **Depends on:** design sign-off')).toEqual({ hvb: 3.5, dependency: 'design sign-off' });
  });

  it('leaves absent or malformed fields undefined', () => {
    expect(bodyFields('No fields here')).toEqual({ hvb: undefined, dependency: undefined });
    expect(bodyFields('HVB: soon\nDepends on:   ')).toEqual({ hvb: undefined, dependency: undefined });
    expect(bodyFields(null)).toEqual({ hvb: undefined, dependency: undefined });
  });

  it('does not read a field mentioned mid-sentence', () => {
    expect(bodyFields('The HVB: 4 value is set elsewhere')).toEqual({ hvb: undefined, dependency: undefined });
  });
});
