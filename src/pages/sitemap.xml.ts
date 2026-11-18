import {env} from 'cloudflare:workers';
import {listBlogPosts} from '../lib/native-blog';
import type {PartnerEnv} from '../lib/partner-admin';
import type { APIRoute } from 'astro';
import { destinations } from '../data/destinations';
import { locations } from '../data/locations';
import { services } from '../data/services';

const staticRoutes = [
  '/',
  '/services/',
  '/destinations/',
  '/about/',
  '/about/founder/',
  '/about/our-team/',
  '/professional-scope/',
  '/contact/',
  '/locations/',
  '/blog/',
  '/partnership/',
  '/privacy/',
  '/terms/',
  '/complaints/',
];

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export const GET: APIRoute = async ({ site }) => {
  const base = (site?.toString() || 'https://signupvisa.com/').replace(/\/$/, '');
  const publishedArticles = await listBlogPosts(env as PartnerEnv,false,200);
  const paths = [
    ...staticRoutes,
    ...publishedArticles.filter((post) => !post.legacy_source_url || post.legacy_redirect_verified === 1).map((post) => '/blog/'+post.slug+'/'),
    ...locations.map((location) => `/locations/${location.slug}/`),
    ...services.map((service) => `/services/${service.slug}/`),
    ...destinations.map((destination) => `/destinations/${destination.slug}/`),
  ];
  const urls = [...new Set(paths)];
  const body = urls.map((path) => `  <url><loc>${escapeXml(`${base}${path === '/' ? '' : path}`)}</loc></url>`).join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`,
    {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  );
};

