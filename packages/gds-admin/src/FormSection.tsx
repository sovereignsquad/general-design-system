import type { ReactNode } from 'react';
import { Box, Text, Stack, Divider } from '@mantine/core';
import { GdsTitle } from '@sovereignsquad/gds-core';

/** Props for {@link FormSection}. */
export interface FormSectionProps {
  /** Section heading (rendered as an `h4`). */
  title: string;
  /** Supporting description under the heading. */
  description?: string;
  /** Section content, stacked with consistent spacing. */
  children: ReactNode;
  /** Render a trailing divider below the section; defaults to `true`. */
  withDivider?: boolean;
}

/** Titled form section: a heading, optional description, a stacked field group, and an optional trailing divider. */
export function FormSection({ title, description, children, withDivider = true }: FormSectionProps) {
  return (
    <Box mb="section-gap-xloose">
      <Box mb="section-gap">
        <GdsTitle order={4}>{title}</GdsTitle>
        {description && <Text c="dimmed" size="sm">{description}</Text>}
      </Box>
      <Stack gap="form-row-gap">
        {children}
      </Stack>
      {withDivider && <Divider my="section-gap-xloose" />}
    </Box>
  );
}
