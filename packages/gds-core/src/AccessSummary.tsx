import type { ReactNode } from 'react';
import { Badge, Card, Group, Stack, Text } from '@mantine/core';
import { GdsTitle } from './GdsExampleScope.client';
import { GDS_ERROR_TEXT_COLOR } from './error-text';

/** Props for {@link AccessSummary}. */
export interface AccessSummaryProps {
  title: string;
  roles: string[];
  scope?: string;
  /** Convenience flag that resolves to the `blocked` state when no explicit `state` is given. */
  blocked?: boolean;
  /** Explicit access state; takes precedence over `blocked`. */
  state?: 'allowed' | 'blocked' | 'forbidden' | 'expired' | 'permission-limited';
  owner?: ReactNode;
  /** Guidance on regaining access; styled as an error hint when access is not allowed. */
  recoveryHint?: ReactNode;
  description?: ReactNode;
}

const accessStateMeta: Record<NonNullable<AccessSummaryProps['state']>, { label: string; color: string }> = {
  allowed: { label: 'Allowed', color: 'teal' },
  blocked: { label: 'Blocked', color: 'red' },
  forbidden: { label: 'Forbidden', color: 'red' },
  expired: { label: 'Expired', color: 'orange' },
  'permission-limited': { label: 'Permission limited', color: 'grape' },
};

/** Card summarizing a resource's access state, roles, scope, owner, and recovery hint, with a state-colored status badge. */
export function AccessSummary({ title, roles, scope, blocked = false, state, owner, recoveryHint, description }: AccessSummaryProps) {
  const resolvedState = state ?? (blocked ? 'blocked' : 'allowed');
  const meta = accessStateMeta[resolvedState];

  return (
    <Card withBorder radius="lg" padding="card-padding-loose">
      <Stack gap="stack-gap-tight">
        <Group justify="space-between" align="center">
          <GdsTitle order={4}>{title}</GdsTitle>
          <Badge color={meta.color} variant="light">
            {meta.label}
          </Badge>
        </Group>
        <Group gap="inline-gap-xtight">
          {roles.map((role) => (
            <Badge key={role} variant="outline">
              {role}
            </Badge>
          ))}
        </Group>
        {scope ? (
          <Text size="sm" c="dimmed">
            Scope: {scope}
          </Text>
        ) : null}
        {owner ? (
          <Text size="sm" c="dimmed">
            Owner: {owner}
          </Text>
        ) : null}
        {recoveryHint ? (
          <Text size="sm" c={resolvedState === 'allowed' ? 'dimmed' : GDS_ERROR_TEXT_COLOR}>
            {recoveryHint}
          </Text>
        ) : null}
        {description ? <Text size="sm">{description}</Text> : null}
      </Stack>
    </Card>
  );
}
