import Studio from '@/components/Studio';

/** Crawlable, honest supporting content outside the client-only application. */
export default function Home(){return <>
  <Studio/>
  <section className="pc-seo-content" aria-label="How personalized interview preparation works">
    <div className="section-kicker">COMPANY-SPECIFIC INTERVIEW PREPARATION</div>
    <h2>Prepare for your next interview with a plan grounded in your role.</h2>
    <p>Prep Studio combines public company research, a job description and an optional résumé to help you practice the skills that matter. Build an editable study roadmap, tackle real-world questions and rehearse behavioral interviews. Every sourced research finding has a link, and hypothetical practice questions are never passed off as leaked employer interviews.</p>
    <div className="pc-seo-grid">
      <article><h3>Company-specific interview research with sources</h3><p>Review public information about a company's products, hiring context, job responsibilities, and technologies. The evidence review distinguishes cited findings from unknowns so you know what deserves your attention.</p></article>
      <article><h3>Coding, .NET, SQL and practical problem solving</h3><p>Use the browser coding studio for hands-on exercises when your role calls for code. Work through C#, dependency injection, SQL, DSA, debugging, and realistic engineering tickets.</p></article>
      <article><h3>Personalized interview preparation beyond software engineering</h3><p>Customize interview practice for GIS developers and technicians, cybersecurity professionals, DevOps and cloud engineers, analysts, IT specialists, and other roles.</p></article>
      <article><h3>Custom 1-day, 3-day, 7-day, 14-day and flexible roadmaps</h3><p>Choose a last-minute cramming plan or a longer schedule. Edit, rearrange, complete, and add study topics. Use your background to shape behavioral examples and mock interview practice.</p></article>
    </div>
    <p className="pc-seo-note">Prep Studio is an independent practice tool. It is not affiliated with the employers researched and cannot guarantee their interview questions or hiring outcomes.</p>
  </section>
 </>}
