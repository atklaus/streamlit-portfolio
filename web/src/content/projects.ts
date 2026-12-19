export type Project = {
  slug: string; title: string; discipline: string; description: string;
  href: string; kind: 'platform' | 'basketball' | 'landscape' | 'references';
};

// During coexistence, explicit absolute URLs keep demos on the existing app origin.
export const projects: Project[] = [
  { slug: 'databuilds-platform', title: 'The DataBuilds platform', discipline: 'Data infrastructure',
    description: 'The infrastructure behind this site. From ingestion and dbt models to object storage, lineage and application serving.',
    href: 'https://databuilds.dev/app/data_platform', kind: 'platform' },
  { slug: 'wnba-elite-impact', title: 'WNBA Elite Impact', discipline: 'Applied machine learning',
    description: 'A structured feature and inference pipeline exploring the relationship between college performance and elite professional career impact.',
    href: '/work/wnba-elite-impact', kind: 'basketball' },
  { slug: 'landscape-intelligence', title: 'Landscape Intelligence', discipline: 'Computer vision',
    description: 'An image classification pipeline that connects full-frame preprocessing, tiled model inference and interpretable results.',
    href: '/work/landscape-intelligence', kind: 'landscape' },
  { slug: 'reference-cleaner', title: 'Reference Cleaner', discipline: 'Data quality',
    description: 'Parse, normalize and reconcile bibliographic references across Scopus and Web of Science exports.',
    href: 'https://databuilds.dev/app/bibliometrix_reference_cleaner', kind: 'references' },
];

export const experiments = [
  { title: 'Conway’s Game of Life', detail: 'Cellular automata and emergent behavior', href: 'https://databuilds.dev/app/game_of_life' },
  { title: 'Monte Carlo Ellipses', detail: 'Numerical methods and geometry', href: 'https://databuilds.dev/app/ellipses' },
  { title: 'Happy Prime', detail: 'Number theory and algorithms', href: 'https://databuilds.dev/app/happy_prime' },
];

export const navigation = [
  { path: '/work', label: 'Work' }, { path: '/stack', label: 'Stack' },
  { path: '/notes', label: 'Notes' }, { path: '/lab', label: 'Lab' },
  { path: '/about', label: 'About' },
] as const;

export const routeTitles: Record<string, string> = {
  '/': 'Better data. Better intelligence.', '/work': 'Work', '/work/platform': 'The DataBuilds platform', '/work/reference-cleaner': 'Reference Cleaner', '/work/wnba-elite-impact': 'WNBA Elite Impact', '/work/landscape-intelligence': 'Landscape Intelligence', '/stack': 'Stack',
  '/notes': 'Notes', '/lab': 'Lab', '/about': 'About',
};

export function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}
