import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { GdsExampleScope } from '@sovereignsquad/gds-core';
import { renderWithGds } from '../../../test-utils/render';
import { PageHeader } from './PageHeader';
import { WorkspaceHeader } from './WorkspaceHeader';

describe('admin headers inside an example', () => {
  it('title the page with h1, and with h2 inside GdsExampleScope', () => {
    renderWithGds(
      <>
        <PageHeader title="Admin page" />
        <GdsExampleScope>
          <PageHeader title="Example admin header" />
          <WorkspaceHeader title="Example workspace header" />
        </GdsExampleScope>
      </>,
    );
    expect(screen.getAllByRole('heading', { level: 1 }).map((heading) => heading.textContent)).toEqual(['Admin page']);
    expect(screen.getByRole('heading', { level: 2, name: 'Example admin header' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Example workspace header' })).toBeTruthy();
  });
});
