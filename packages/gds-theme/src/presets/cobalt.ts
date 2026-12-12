import { defineGdsThemePreset } from './define';
import { neutralVibe } from './default';
import { COBALT_IDENTITY } from './identities';
import { GDS_COBALT_PRIMARY, GDS_COBALT_PRIMARY_DARK, emitCobaltCssVariables } from '../semantic-token-source';

// Tailwind-family blue ramp; index 6 is the action blue.
const COBALT_RAMP = [
  '#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', GDS_COBALT_PRIMARY_DARK, '#3b82f6', GDS_COBALT_PRIMARY, '#1d4ed8', '#1e40af', '#1e3a8a',
] as const;

export default defineGdsThemePreset({
  id: 'cobalt',
  catalog: {
    label: 'Cobalt',
    description: 'Calm and practical: one saturated blue for actions, white surfaces with a border and a soft shadow, and the Inter typeface. Suited to sign-in, account and admin pages.',
    runtimeLane: 'resolveGdsThemePreset(cobalt)',
  },
  mantine: ({ extendGdsTheme }) => extendGdsTheme({
    colors: { cobalt: [...COBALT_RAMP] },
    primaryColor: 'cobalt',
    // Pinned in both schemes so dark does not fall back to Mantine's shade 8.
    primaryShade: { light: 6, dark: 6 },
  }),
  semanticOverrides: emitCobaltCssVariables(),
  vibe: {
    ...neutralVibe,
    id: 'cobalt',
    label: 'Cobalt',
    axes: COBALT_IDENTITY,
    primary: GDS_COBALT_PRIMARY,
    // Blue-700: keeps the focus ring in the action family; 6.41:1 on the light canvas.
    accent: '#1d4ed8',
    glow: 'rgba(37, 99, 235, 0.12)',
    canvasLight: '#f8fafc',
    canvasDark: '#0b1220',
    shellLight: 'rgba(255, 255, 255, 0.94)',
    shellDark: 'rgba(11, 18, 32, 0.94)',
    surfaceLight: '#ffffff',
    surfaceDark: '#1a2540',
    borderLight: '#e2e8f0',
    borderDark: '#2b3a55',
    textLight: '#111827',
    textDark: '#f1f5f9',
    mutedLight: '#64748b',
    mutedDark: '#9fadc2',
    gradient: 'none',
    hero: 'none',
    flatSurfaces: true,
  },
});
