import { Features, Hero, Nav } from "../components";
import { AnnouncementBar } from "../components/announcement-bar";
import { ComparisonSection } from "../components/comparison-section";
import { MaintainersSection } from "../components/maintainers-section";
import { Footer, SiteDetails } from "../components/site-details";

export default function HomePage() {
  return (
    <>
      <AnnouncementBar />
      <Nav />
      <main>
        <Hero />
        <Features />
        <ComparisonSection />
        <SiteDetails />
        <MaintainersSection />
      </main>
      <Footer />
    </>
  );
}
