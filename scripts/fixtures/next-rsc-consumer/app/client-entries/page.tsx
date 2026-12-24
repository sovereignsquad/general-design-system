import { AdminCheckbox, AdminDataTable, AdminFileUpload, AdminSelect, AdminTextInput, AdminTextarea, DataTable } from '@sovereignsquad/gds-admin/client';
import { StatsStrip } from '@sovereignsquad/gds-admin/server';
import { PeriodSelector, PublicNav, SemanticButton } from '@sovereignsquad/gds-core/client';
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
      <AdminDataTable rows={[{ name: 'admin-sorted-row' }]} columns={[{ key: 'name', header: 'Sortable name', sortable: true }]} getRowKey={(row) => row.name} />
      <AdminTextInput name="title" label="Text field" value="" />
      <AdminTextarea name="notes" label="Textarea field" value="" />
      <AdminCheckbox name="agree" label="Checkbox field" checked={false} />
      <AdminSelect name="kind" label="Select field" value={null} data={['one']} />
      <AdminFileUpload name="file" label="File field" value={null} />
      <PeriodSelector label="Period field" value="week" options={[{ value: 'week', label: 'Week' }]} />
      <PublicNav items={[{ id: 'docs', label: 'Nav link', href: '/table' }, { id: 'tab', label: 'Nav button' }]} activeId="docs" />
      <StatsStrip stats={[{ label: 'admin-server-stat', value: 2 }]} />
      <SimpleDataTable columns={[{ key: 'a', header: 'A' }]} rows={[{ a: 'core-server-row' }]} />
    </main>
  );
}
