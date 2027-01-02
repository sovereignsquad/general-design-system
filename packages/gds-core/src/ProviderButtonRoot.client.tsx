'use client';

import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Button, type ButtonProps } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';

function useContinueLabel(providerLabel: string) {
  const { t } = useGdsTranslation();
  return t('gds.providerIdentity.continueWith', 'Continue with {provider}').replace('{provider}', () => providerLabel);
}

/** The default label of a provider button, in the active locale. */
export function ProviderContinueLabel({ providerLabel }: { providerLabel: string }) {
  return <>{useContinueLabel(providerLabel)}</>;
}

/** The button of `ProviderIdentityButton`, named by its label without the description and notes below it. */
export function ProviderButtonRoot({ providerLabel, label, 'aria-label': ariaLabel, ...rest }: ButtonProps & Omit<ComponentPropsWithoutRef<'button'>, keyof ButtonProps> & {
  providerLabel: string;
  label?: ReactNode;
  component?: 'a';
  href?: string;
}) {
  const continueLabel = useContinueLabel(providerLabel);
  const name = label ?? continueLabel;
  return <Button aria-label={ariaLabel ?? (typeof name === 'string' ? name : undefined)} {...(rest as ButtonProps)} />;
}
