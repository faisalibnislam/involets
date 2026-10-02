/* Every page of the marketing site, for scripts/build-site.mjs to write and
   scripts/build-seo.mjs to list in the sitemap. `sources` are the files a
   page is made from, which is where its lastmod comes from. */
import { home } from './home.mjs';
import { featurePages } from './features.mjs';
import { pricing } from './pricing.mjs';
import { helpPages } from './help.mjs';
import { useCasePages } from './usecases.mjs';

const SHARED = ['site/layout.mjs'];

export const PAGES = [
  { ...home(), changefreq: 'weekly', priority: '1.0', sources: [...SHARED, 'site/home.mjs', 'site/plans.mjs'] },
  ...featurePages().map((p) => ({ ...p, changefreq: 'monthly', priority: p.route === '/features' ? '0.9' : '0.8', sources: [...SHARED, 'site/features.mjs'] })),
  { ...pricing(), changefreq: 'monthly', priority: '0.9', sources: [...SHARED, 'site/pricing.mjs', 'site/plans.mjs'] },
  ...useCasePages().map((p) => ({ ...p, changefreq: 'monthly', priority: '0.7', sources: [...SHARED, 'site/usecases.mjs'] })),
  ...helpPages().map((p) => ({ ...p, changefreq: 'monthly', priority: p.route === '/help' ? '0.7' : '0.6', sources: [...SHARED, 'site/help.mjs'] })),
];
