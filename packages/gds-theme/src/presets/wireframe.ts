import { defineGdsThemePreset } from './define';
import { neutralVibe } from './default';
import { WIREFRAME_IDENTITY } from './identities';

export default defineGdsThemePreset({
  id: 'wireframe',
  catalog: {
    label: 'Wireframe sketch',
    description: 'A low-fidelity prototype look: handwritten type, grey dashed sketch strokes on paper, flat boxes and no decoration.',
    runtimeLane: 'resolveGdsThemePreset(wireframe)',
  },
  mantine: ({ extendGdsTheme }) => extendGdsTheme({ primaryColor: 'gray', primaryShade: { light: 7, dark: 3 }, autoContrast: true }),
  vibe: {
    ...neutralVibe,
    id: 'wireframe',
    label: 'Wireframe sketch',
    axes: WIREFRAME_IDENTITY,
    primary: '#3d3d3d',
    accent: '#6d6d6d',
    glow: 'rgba(61, 61, 61, 0.12)',
    canvasLight: '#f7f7f5',
    canvasDark: '#1c1c1c',
    shellLight: 'rgba(247, 247, 245, 0.98)',
    shellDark: 'rgba(28, 28, 28, 0.98)',
    surfaceLight: '#ffffff',
    surfaceDark: 'rgba(38, 38, 38, 0.98)',
    borderLight: '#5c5c5c',
    borderDark: '#9a9a9a',
    textLight: '#2b2b2b',
    textDark: '#ededed',
    mutedLight: '#5f5f5f',
    mutedDark: '#c8c8c8',
    gradient: 'radial-gradient(circle at 50% 0%, rgba(0, 0, 0, 0.03), transparent 40%)',
    hero: 'linear-gradient(135deg, rgba(0, 0, 0, 0.04), rgba(0, 0, 0, 0.02))',
    flatSurfaces: true,
  },
});
