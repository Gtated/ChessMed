import GameHero from '../components/home/GameHero';
import TournamentsSection from '../components/home/TournamentsSection';
import LearnPathSection from '../components/home/LearnPathSection';
import PlayzoneSection from '../components/home/PlayzoneSection';
import StreaksAndTitlesSection from '../components/home/StreaksAndTitlesSection';
import CoachingSection from '../components/home/CoachingSection';
import ParentsAndAppSection from '../components/home/ParentsAndAppSection';
import SEO from '../components/SEO';

export default function Home() {
  const homeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'EducationalOrganization',
        '@id': 'https://chessmed.com/#organization',
        name: 'ChessMed Academy',
        url: 'https://chessmed.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://chessmed.com/favicon.svg',
        },
        description:
          'Leading global online chess academy providing structured 1-on-1 coaching, weekly tournaments with cash prizes, and FIDE-standard training for children and adults.',
        telephone: '+919425782019',
        email: 'hello@chessmed.com',
        sameAs: ['https://wa.me/919425782019'],
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          reviewCount: '240',
          bestRating: '5',
          worstRating: '1',
        },
      },
      {
        '@type': 'Course',
        name: 'Online Chess Mastery Program (Beginner to FIDE Rated)',
        description:
          'Comprehensive interactive chess training covering tactical patterns, opening repertoires, endgame techniques, and live tournament practice.',
        provider: {
          '@id': 'https://chessmed.com/#organization',
        },
        educationalCredentialAwarded:
          'ChessMed Academy Certificate of Completion',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          category: 'Free Demo Class Available',
        },
      },
    ],
  };

  return (
    <div className="bg-[#0b1220] text-[#e2e8f0]">
      <SEO
        title="ChessMed Academy | Elite Online Chess Coaching For Kids & Adults"
        description="Learn chess with FIDE certified masters. Structured 1-on-1 online chess classes, daily tactical quizzes, weekly Sunday rapid tournaments, and personalized training plans."
        keywords="online chess coaching, best chess classes for kids, learn chess online, chess grandmaster training, FIDE rated chess coaches, online chess tournaments, chess classes India, chess coaching USA, free chess demo"
        canonical="/"
        schema={homeSchema}
      />
      <GameHero />
      <TournamentsSection />
      <LearnPathSection />
      <PlayzoneSection />
      <StreaksAndTitlesSection />
      <CoachingSection />
      <ParentsAndAppSection />
    </div>
  );
}
