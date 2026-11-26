import { Hero } from "@/components/landing/hero";
import { SiteNav } from "@/components/landing/site-nav";
import { SiteFooter } from "@/components/landing/site-footer";
import { Analytics, Faq, Features, FinalCta, HowItWorks, Integrations, Pricing, TrustBar } from "@/components/landing/sections";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <SiteNav />
      <main>
        <Hero />
        <TrustBar />
        <Features />
        <HowItWorks />
        <Integrations />
        <Analytics />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
