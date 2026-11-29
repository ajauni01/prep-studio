import type { Metadata } from 'next';
import './globals.css';
import './refined.css';
import './ide.css';
import './builder.css';
import './roadmap.css';
import './role-practice.css';
import './welcome-theme.css';
import './journey.css';

const rawSite=process.env.NEXT_PUBLIC_SITE_URL;
const publicSite=rawSite&&/^https:\/\/[^\s]+$/.test(rawSite)&&!rawSite.includes('your-project')?rawSite.replace(/\/$/,''):undefined;
export const metadata:Metadata={
  title:{default:'Prep Studio | Company-Specific Interview Preparation',template:'%s | Prep Studio'},
  description:'Build a company-specific interview roadmap with cited public research, résumé-aware behavioral practice, technical questions, coding exercises and realistic mock interviews for software, GIS, DevOps, cybersecurity and more.',
  applicationName:'Prep Studio',
  keywords:['personalized interview preparation','company-specific interview questions','interview study roadmap','software engineer interview practice','GIS interview questions','DevOps interview preparation','behavioral interview practice','coding interview sandbox'],
  ...(publicSite?{metadataBase:new URL(publicSite),alternates:{canonical:'/'},openGraph:{title:'Prep Studio — Interview preparation for your company and role',description:'Research with sources. Customize your roadmap. Practice technical and behavioral interviews.',url:'/',siteName:'Prep Studio',type:'website'},twitter:{card:'summary_large_image',title:'Prep Studio — Company-specific interview preparation'}}:{}),
  robots:{index:!!publicSite,follow:!!publicSite},
};

/** Set the shared document language and wrap every route with the global styles above. */
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
 return <html lang="en"><body>{children}</body></html>;
}
