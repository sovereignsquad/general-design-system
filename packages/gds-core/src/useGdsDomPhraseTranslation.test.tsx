import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { Modal } from '@mantine/core';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { ConfirmDialog } from './ConfirmDialog';
import { useGdsDomPhraseTranslation } from './useGdsDomPhraseTranslation.client';

const loadIndex = async (locale: string) => new Map(locale === 'de' ? [['Delete project', 'Projekt löschen'], ['Page text', 'Seitentext']] : []);

function App({ locale, opened, overlays }: { locale: string; opened: boolean; overlays?: boolean }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  useGdsDomPhraseTranslation({ root, locale, loadIndex, overlays });
  return (
    <GdsProvider>
      <main ref={setRoot}>Page text</main>
      <Modal opened={opened} onClose={() => {}} title="Delete project" transitionProps={{ duration: 0 }}>Body</Modal>
    </GdsProvider>
  );
}

describe('useGdsDomPhraseTranslation overlays (#1117)', () => {
  it('translates a dialog opened after the page, and restores it in English', async () => {
    const { rerender } = render(<App locale="de" opened={false} overlays />);
    await screen.findByText('Seitentext');
    rerender(<App locale="de" opened overlays />);
    await screen.findByText('Projekt löschen');
    rerender(<App locale="en" opened overlays />);
    await screen.findByText('Delete project');
    expect(screen.getByText('Page text')).toBeTruthy();
  });

  it('stops following an overlay that left the page, and follows it again when it returns', async () => {
    render(<App locale="de" opened={false} overlays />);
    await screen.findByText('Seitentext');
    const portal = document.createElement('div');
    portal.setAttribute('data-portal', '');
    portal.textContent = 'Delete project';
    document.body.append(portal);
    await waitFor(() => expect(portal.textContent).toBe('Projekt löschen'));
    portal.remove();
    await act(async () => {});
    portal.textContent = 'Page text';
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(portal.textContent).toBe('Page text');
    document.body.append(portal);
    await waitFor(() => expect(portal.textContent).toBe('Seitentext'));
    portal.remove();
  });

  it('leaves overlays alone without the option', async () => {
    render(<App locale="de" opened />);
    await screen.findByText('Seitentext');
    await act(async () => {});
    await waitFor(() => expect(screen.getByText('Delete project')).toBeTruthy());
  });

  it('keeps the name a dialog asks for as it must be typed', async () => {
    const withName = async () => new Map([['Launch plan', 'Startplan'], ['Delete project', 'Projekt löschen']]);
    function Typed() {
      const [root, setRoot] = useState<HTMLElement | null>(null);
      useGdsDomPhraseTranslation({ root, locale: 'de', loadIndex: withName, overlays: true });
      return (
        <GdsProvider locale="de">
          <main ref={setRoot} />
          <ConfirmDialog opened onClose={() => {}} onConfirm={() => {}} title="Delete project" requireText="Launch plan">Launch plan</ConfirmDialog>
        </GdsProvider>
      );
    }
    render(<Typed />);
    await screen.findByText('Startplan');
    expect(document.querySelector('label bdi')?.textContent).toBe('Launch plan');
  });
});
