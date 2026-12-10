import { defineGdsThemePreset } from './define';
import { neutralVibe } from './default';
import { MONOCHROME_IDENTITY } from './identities';

export default defineGdsThemePreset({
  id: 'monochrome',
  catalog: {
    label: 'Monochrome',
    description: 'Black and white only: square corners, heavy strokes, uppercase labels and no shadows or tint.',
    runtimeLane: 'resolveGdsThemePreset(monochrome)',
  },
  mantine: ({ extendGdsTheme }) => extendGdsTheme({ primaryColor: 'gray', primaryShade: { light: 9, dark: 0 }, autoContrast: true }),
  vibe: {
    ...neutralVibe,
    id: 'monochrome',
    label: 'Monochrome',
    axes: MONOCHROME_IDENTITY,
    primary: '#111111',
    // Grey clears 3:1 non-text contrast on both the white and the black canvas.
    accent: '#6b6b6b',
    glow: 'rgba(0, 0, 0, 0.12)',
    canvasLight: '#ffffff',
    canvasDark: '#000000',
    shellLight: 'rgba(255, 255, 255, 0.96)',
    shellDark: 'rgba(0, 0, 0, 0.96)',
    surfaceLight: '#ffffff',
    surfaceDark: 'rgba(18, 18, 18, 0.96)',
    borderLight: '#111111',
    borderDark: '#f2f2f2',
    textLight: '#000000',
    textDark: '#ffffff',
    mutedLight: '#4a4a4a',
    mutedDark: '#c4c4c4',
    gradient: 'radial-gradient(circle at 50% 0%, rgba(0, 0, 0, 0.04), transparent 40%)',
    hero: 'linear-gradient(135deg, rgba(0, 0, 0, 0.06), rgba(0, 0, 0, 0.02))',
    flatSurfaces: true,
  },
});
