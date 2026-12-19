import metadata from './routes.json';

export const platform = {
  slug: 'databuilds-platform',
  title: 'The DataBuilds platform',
  discipline: 'Data engineering',
  description: "At some point, building this website became a data engineering project of its own. Here's a look at how I've put everything together, from collecting and storing data to transforming it with DuckDB and dbt.",
  href: '/work/platform',
  action: 'How this site works',
};

export const projects = [
  {
    slug: 'wnba-elite-impact',
    title: 'WNBA Elite Impact',
    discipline: 'Machine learning',
    description: "How much can a player's college basketball career tell us about their future in the WNBA? I built a model using historical NCAA and WNBA statistics to find out.",
    href: '/work/wnba-elite-impact',
    kind: 'basketball',
    action: 'Try the model',
  },
  {
    slug: 'landscape-intelligence',
    title: 'Landscape Image Classifier',
    discipline: 'Computer vision',
    description: 'I trained a neural network on thousands of labeled images to see how well it could identify different types of landscapes. Upload a photo and see what it thinks.',
    href: '/work/landscape-intelligence',
    kind: 'landscape',
    action: 'Upload a photo',
  },
  {
    slug: 'reference-cleaner',
    title: 'Reference Cleaner',
    discipline: 'Research tools',
    description: "If you've ever combined research citations from multiple databases, you've probably dealt with duplicate references and inconsistent formatting. I built this tool to make that process a little easier.",
    href: '/work/reference-cleaner',
    kind: 'references',
    action: 'Clean your references',
  },
] as const;

export const labIntro = "A few smaller projects I've put together over the years, mostly because I was curious how something worked.";

export const experiments = [
  { title: "Conway's Game of Life", detail: 'Seeing how a few simple rules can produce some surprisingly complex patterns.', href: '/lab#life' },
  { title: 'Monte Carlo Ellipses', detail: 'Estimating the overlap between two ellipses using random points.', href: '/lab#ellipses' },
  { title: 'Happy Prime', detail: 'Finding numbers that are both happy and prime.', href: '/lab#happy-prime' },
];

export const navigation = [
  { path: '/work', label: 'Projects' }, { path: '/stack', label: 'Stack' },
  { path: '/notes', label: 'Notes' }, { path: '/lab', label: 'Lab' },
  { path: '/about', label: 'About' },
] as const;

export const routeTitles: Record<string,string> = Object.fromEntries(
  Object.entries(metadata).map(([path,[title]])=>[path,title])
);
export function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}
