// All the words and pictures on the site. Edit here; the player follows.

/** A line on an album. Icons sit after the words, joined by a plus. With a url, picking it opens the link. */
export type Track = string | { title: string; icons?: { src: string; name: string }[]; url?: string };

export interface Album {
  id: string;
  name: string;
  role: string;
  year: string;
  /** What happened there, listed like songs. */
  tracks: Track[];
  url?: string;
  art: string;
  /** Page color while this album is up, and the cover's own color. */
  page: string;
  cover: string;
  dark?: boolean;
}

export const ALBUMS: Album[] = [
  {
    id: 'launchpoint',
    name: 'Launchpoint',
    role: 'Where I work now',
    year: 'Now',
    tracks: [
      'Leading socials + growth marketing',
      '$2.85M in pipeline generated in <2 months',
      { title: '$45M Series A', url: 'https://x.com/Tristanrhee3/status/2133230697686978860' },
    ],
    url: 'https://launchpointhq.com',
    art: '/new/crystal-dark.webp',
    page: '#4545FF',
    cover: '#4545FF',
    dark: true,
  },
  {
    id: 'gallium',
    name: 'Gallium',
    role: 'Growth lead',
    year: '2026',
    tracks: [
      'First growth hire',
      '0 → $1M ARR',
      {
        title: '300M+ impressions on',
        icons: [
          { src: '/new/linkedin.svg', name: 'LinkedIn' },
          { src: '/new/x.svg', name: 'X' },
        ],
      },
      'Built SEO, GEO, and Twitter ghostwriter products',
      '$4M pre-seed raised',
    ],
    url: 'https://gallium.ai',
    art: '/new/3d-gallium.webp',
    page: '#FAF9F5',
    cover: '#A2B2E5',
  },
  {
    id: 'stealth',
    name: 'Stealth',
    role: 'AI-native solo agency',
    year: '',
    tracks: [
      'LinkedIn content for B2B SaaS that drives revenue',
      'Clients backed by a16z, YC, SPC',
      '7 figures in revenue generated for startups',
    ],
    art: '/new/3d-stealth.webp',
    page: '#232227',
    cover: '#000000',
    dark: true,
  },
  {
    id: 'hermes',
    name: 'Hermes AI',
    role: 'Founder',
    year: '2025',
    tracks: [
      'Matching engineers with startups',
      '5M impressions on LinkedIn',
      '7K users, $0 CAC',
      '$15K in recruiting contracts',
      'Further AI (YC W24), Pax Historia (YC F24)',
    ],
    url: 'http://joinhermes.co/',
    art: '/new/3d-hermes.webp',
    page: '#FFC2D9',
    cover: '#5A0F2B',
  },
  {
    id: 'lockd',
    name: 'Lockd',
    role: 'Founder',
    year: '2025',
    tracks: ['Kalshi for friend groups', '100+ users'],
    url: 'https://getlockd.app/',
    art: '/new/3d-lockd.webp',
    page: '#5B2BD9',
    cover: '#1B1530',
    dark: true,
  },
];

export const PHOTOS = [
  { src: '/new/whitney.webp', place: 'Mount Whitney, CA', date: 'Aug 2024' },
  { src: '/new/bigsur.webp', place: 'Big Sur, CA', date: 'Jan 2025' },
  { src: '/new/halfdome.webp', place: 'Half Dome, Yosemite', date: 'Sept 2023' },
  { src: '/new/bear.webp', place: 'Wyoming', date: 'June 2024' },
  { src: '/new/zion.webp', place: 'Zion National Park, UT', date: 'May 2024' },
  { src: '/new/tetons.webp', place: 'Wyoming', date: 'June 2024' },
  { src: '/new/hawaii.webp', place: 'Black Sand Beach, HI', date: 'Dec 2023' },
  { src: '/new/newyork.webp', place: 'New York City', date: 'July 2024' },
];

export const BOOKS = [
  { title: 'The Alchemist', author: 'Paulo Coelho', src: '/new/alchemist.webp', spine: '#C4200F' },
  { title: 'The Sympathizer', author: 'Viet Thanh Nguyen', src: '/new/sympathizer.webp', spine: '#C02426' },
  { title: 'East of Eden', author: 'John Steinbeck', src: '/new/eden.webp', spine: '#5C625C' },
];

export const ESSAYS = [
  {
    title: 'The Rise of the Content Engineer',
    where: 'Gallium, April 2026',
    url: 'https://gallium.ai/blog/rise-of-the-content-engineer',
  },
];

export const EMAIL = 'aidan.nt76@gmail.com';
export const GAME = 'https://merptopia.vercel.app';
export const RESUME = '/assets/AidanNguyen_Tran_Resume (2).pdf';

export const LINKS = [
  { title: 'X', url: 'https://x.com/aids97426477' },
  { title: 'LinkedIn', url: 'https://www.linkedin.com/in/aidan-nguyen-tran-277a3a258/' },
  { title: 'GitHub', url: 'https://github.com/Aidan1223f' },
  { title: 'Instagram', url: 'https://www.instagram.com/ngyntrnn/' },
  { title: 'Resume', url: RESUME },
  { title: 'Email', url: `mailto:${EMAIL}` },
];

export const HOME_PAGE_COLOR = '#A2B2E5';
