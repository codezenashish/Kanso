import { Features, Hero, Nav } from "../components";
import { ComparisonSection } from "../components/comparison-section";
import { MaintainersSection } from "../components/maintainers-section";
import { Footer, SiteDetails } from "../components/site-details";

export default function HomePage() {
  return (
    <>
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
