// Exact third-party versions the release-chain consumer gates install. The gates import them
// from here, and the reference site's supported-versions table is generated from the same
// values (scripts/generate-site-facts.mjs).

/** Packed-consumer smoke lines run by verify:mantine (scripts/verify-mantine8-compat.mjs). */
export const MANTINE_CONSUMER_MATRICES = [
  {
    label: 'Mantine 7 / React 18',
    mantineVersion: '7.17.8',
    reactVersion: '18.3.1',
    reactTypesVersion: '18.3.31',
    reactDomTypesVersion: '18.3.7',
  },
  {
    label: 'Mantine 8 / React 19',
    mantineVersion: '8.3.6',
    reactVersion: '19.2.0',
    reactTypesVersion: '19.2.2',
    reactDomTypesVersion: '19.2.2',
  },
  {
    label: 'Mantine 9 / React 19',
    mantineVersion: '9.2.1',
    reactVersion: '19.2.0',
    reactTypesVersion: '19.2.2',
    reactDomTypesVersion: '19.2.2',
  },
];

/** The Next.js App Router consumer built by verify:next-server-components. */
export const NEXT_RSC_CONSUMER = {
  next: '16.4.6',
  react: '19.2.0',
  'react-dom': '19.2.0',
  '@mantine/core': '8.3.18',
  '@mantine/hooks': '8.3.18',
  '@mantine/dates': '8.3.18',
  '@mantine/modals': '8.3.18',
  '@mantine/notifications': '8.3.18',
  '@tabler/icons-react': '3.36.1',
  dayjs: '1.11.13',
  typescript: '5.9.3',
  '@types/react': '19.2.2',
  '@types/node': '24.10.1',
};

/** The package manager, bundler and runtime of the umbrella-only consumer built by verify:umbrella-stylesheets. */
export const UMBRELLA_CONSUMER = {
  pnpm: '11.5.1',
  vite: '8.3.8',
  next: NEXT_RSC_CONSUMER.next,
  react: NEXT_RSC_CONSUMER.react,
  'react-dom': NEXT_RSC_CONSUMER['react-dom'],
};
