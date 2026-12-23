import { AdminDataTable, DataTable } from '@sovereignsquad/gds-admin/client';
import { StatsStrip } from '@sovereignsquad/gds-admin/server';
import { SemanticButton } from '@sovereignsquad/gds-core/client';
import { SimpleDataTable } from '@sovereignsquad/gds-core/server';
import { GdsVibeThemeScope } from '@sovereignsquad/gds-theme/client';
import { getGdsThemePresets } from '@sovereignsquad/gds-theme/server';
import { AdminPageHeader } from '@sovereignsquad/gds/client';
import { PageHeader } from '@sovereignsquad/gds/server';

export default function ClientEntriesPage() {
  const preset = getGdsThemePresets().find((entry) => entry.id === 'harbor');
  return (
    <main>
      <PageHeader title="Server entries" />
      <AdminPageHeader title="Umbrella client entry" />
      <GdsVibeThemeScope presetId="gilded">
        <SemanticButton action="save" data-probe="core-client" />
      </GdsVibeThemeScope>
      <p data-probe="preset">{preset?.id}</p>
      <DataTable data={[{ name: 'admin-client-row' }]} columns={[{ key: 'name', label: 'Name' }]} />
      <AdminDataTable rows={[{ name: 'admin-table-row' }]} columns={[{ key: 'name', header: 'Name' }]} getRowKey={(row) => row.name} />
      <StatsStrip stats={[{ label: 'admin-server-stat', value: 2 }]} />
      <SimpleDataTable columns={[{ key: 'a', header: 'A' }]} rows={[{ a: 'core-server-row' }]} />
    </main>
  );
}
