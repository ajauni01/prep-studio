import Studio from "@/components/Studio";

/** Supply the public landing copy to Studio, which decides whether to show landing, setup, or workspace. */
export default function Home() {
  return <Studio landingDetails={
    <section className="journey-detail" aria-labelledby="journey-detail-title">
      <div className="journey-details-heading">
        <h2 id="journey-detail-title">What makes the practice yours</h2>
      </div>
      <div className="journey-detail-list">
        <article>
          <h3>Sources you can open</h3>
          <p>Company research links to public sources and shows where information is unclear.</p>
        </article>
        <article>
          <h3>Questions for your role</h3>
          <p>Work through scenarios for software, GIS, cybersecurity, DevOps, analytics, and more. Add résumé highlights for behavioral practice.</p>
        </article>
        <article>
          <h3>Feedback with a next step</h3>
          <p>Rehearse out loud, edit your transcript, and get feedback you can use in your next answer.</p>
        </article>
      </div>
      <p className="journey-detail-note">Prep Studio is independent from the employers it covers. The examples are for practice.</p>
    </section>
  }/>;
}
