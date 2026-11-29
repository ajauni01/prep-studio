import type {ReactNode} from 'react';
import Link from 'next/link';

/** Renders policy pages with a shared heading, navigation, and optional support address. */
export default function LegalLayout({title,updated,children}:{title:string;updated:string;children:ReactNode}){
 const contact=process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
 return <main className="legal-shell">
  <header className="legal-top"><Link href="/" className="legal-brand">prep<span>studio</span></Link><nav><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav></header>
  <article className="legal-paper"><p className="legal-overline">POLICIES & TRANSPARENCY</p><h1>{title}</h1><small>Last updated {updated}</small>{children}{contact&&<section><h2>Contact</h2><p>Questions? Email <a href={`mailto:${contact}`}>{contact}</a>.</p></section>}</article>
  <footer className="legal-footer"><Link href="/">Back to Prep Studio</Link></footer>
 </main>;
}
