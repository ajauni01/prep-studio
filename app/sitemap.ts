import type {MetadataRoute} from 'next';
import { createPublicCommunityClient } from '@/lib/community-server';
export const dynamic = 'force-dynamic';
/** Publish canonical marketing/legal routes and approved community entries for a configured public site. */
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const site=process.env.NEXT_PUBLIC_SITE_URL;
 if(!site||!/^https:\/\/[^\s]+$/.test(site)||site.includes('your-project'))return [];
 const root=site.replace(/\/$/,'');
 const paths=['', '/community', '/community/guidelines', '/privacy', '/terms'];
 const pages=paths.map(path=>({url:root+path,changeFrequency:path===''?'weekly' as const:'yearly' as const,priority:path===''?1:path==='/community'?0.8:0.35}));
 const db=createPublicCommunityClient();
 if(!db)return pages;
 const {data,error}=await db.from('community_public_posts').select('id').order('created_at',{ascending:false}).limit(5000);
 if(error)throw new Error('Could not load approved community URLs for the sitemap.');
 return [...pages,...(data||[]).map(post=>({url:`${root}/community/${post.id}`,changeFrequency:'monthly' as const,priority:0.45}))];
}
