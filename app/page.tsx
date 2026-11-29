import Studio from '@/components/Studio';

const productStructuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Prep Studio',
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  description: 'Build a focused interview preparation plan from a role, résumé, job posting, and company research.',
};

/** Render the app landing and onboarding experience with restrained, factual product metadata. */
export default function Home() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productStructuredData) }}/>
    <Studio/>
  </>;
}
