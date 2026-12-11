import { defineGdsThemePreset } from './define';
import { gdsArchetypeAxes } from './archetypes';
import { neutralVibe } from './default';

export default defineGdsThemePreset({
  id: 'brand',
  catalog: {
    label: 'Brand theme generator',
    description: 'Governed brand composition lane.',
    runtimeLane: 'createPublicBrandTheme(...)',
  },
  vibe: {
    ...neutralVibe,
    id: 'brand',
    axes: gdsArchetypeAxes('comfortable-product'),
    label: 'Brand theme generator',
  },
});
