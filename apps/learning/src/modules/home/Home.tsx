import { Container } from '@components/others';
import { Courses } from '@modules/courses/Courses';
import { ContinueLearning } from '@modules/courses/components/ContinueLearning';
import { TESTIMONIALS } from './testimonials';
import { Band, SectionHeading } from '@components/app/sections';
import { Faq, Features, Hero, HowItWorks, StandardsGrid, TeachBanner, Testimonials } from './components';
import { LearnerHome } from './components/LearnerHome';
import { useSelectedUser } from '@stores';

/** The landing page: the pitch, the catalogue, and the reasons to trust it. A learner signed in gets their own home. */
export const Home = () => {
  const isSignedIn = Boolean(useSelectedUser());
  return isSignedIn ? <LearnerHome /> : <Landing />;
};

const Landing = () => (
  <div className="flex flex-col">
    {/* The wash runs edge to edge behind the hero, in the product's own hues, so it reads as a stage. */}
    <Band className="bg-gradient-to-br from-primary/10 via-background to-chart-2/10">
      <Hero />
    </Band>
    <Container>
      <ContinueLearning className="py-12 md:py-16" />
      <StandardsGrid />
    </Container>
    <Band className="border-y border-border bg-muted/30">
      <HowItWorks />
    </Band>
    <Container>
      <div className="pt-12 md:pt-16">
        <SectionHeading
          eyebrow="Catalogue"
          title="Explore courses"
          subtitle="Filter by your standard and subject, or search the whole catalogue."
          action={{ label: 'See the full catalogue', href: '/courses' }}
        />
      </div>
    </Container>
    <Courses isFilter withHeading={false} />
    <Container>
      <Features />
      <TeachBanner />
    </Container>
    <Band className="border-t border-border bg-muted/30">
      <Testimonials testimonials={TESTIMONIALS} />
    </Band>
    <Container>
      <Faq />
    </Container>
  </div>
);
