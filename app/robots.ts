import type {MetadataRoute} from 'next';
/** Restrict indexing until the public site is configured, then publish crawl and sitemap rules. */
export default function robots():MetadataRoute.Robots{
 const site=process.env.NEXT_PUBLIC_SITE_URL;
 const production=site&&/^https:\/\/[^\s]+$/.test(site)&&!site.includes('your-project');
 if(!production)return {rules:[{userAgent:'*',disallow:'/'}]};
 return {rules:[{userAgent:'*',allow:'/',disallow:['/admin/','/api/']}],sitemap:`${site.replace(/\/$/,'')}/sitemap.xml`};
}
