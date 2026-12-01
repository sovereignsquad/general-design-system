import { GdsTourButton, type GdsTourStep } from '@sovereignsquad/gds-core';

/**
 * Consistent "Take the guided tour" control used across every site destination that ships a
 * guided tour. Tours open only from this button: starting one on its own would move the page
 * away from where the visitor landed.
 */
export function SiteTourLauncher({
  tourId,
  steps,
  label,
}: {
  tourId: string;
  steps: GdsTourStep[];
  label?: string;
}) {
  return <GdsTourButton tourId={tourId} steps={steps} label={label} persist="none" />;
}
