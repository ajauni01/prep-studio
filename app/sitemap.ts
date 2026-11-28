import type {MetadataRoute} from 'next';
export default function sitemap():MetadataRoute.Sitemap{
 const site=process.env.NEXT_PUBLIC_SITE_URL;
 if(!site||!/^https:\/\/[^\s]+$/.test(site)||site.includes('your-project'))return [];
 const root=site.replace(/\/$/,'');
 return ['', '/privacy', '/terms'].map(path=>({url:root+path,changeFrequency:path?'yearly':'weekly',priority:path?0.35:1}));
}
