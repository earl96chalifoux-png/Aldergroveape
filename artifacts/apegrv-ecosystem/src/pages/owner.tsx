import { ArrowUpRight, MapPin } from 'lucide-react';
import { Link } from 'wouter';
import { AppShell } from '@/components/app-shell';

export default function OwnerPage() {
  return (
    <AppShell>
      <main className="owner-page" data-testid="page-owner">
        <section className="owner-hero" aria-labelledby="owner-title">
          <div className="owner-photo-column">
            <div className="owner-photo-slot" data-testid="owner-portrait">
              <img
                className="owner-photo-image"
                src={`${import.meta.env.BASE_URL}assets/earl-chalifoux.webp`}
                alt="Portrait of Earl Chalifoux"
                loading="eager"
                decoding="async"
              />
            </div>
            <p className="owner-photo-caption">EARL CHALIFOUX · PROJECT OWNER</p>
          </div>

          <div className="owner-copy">
            <p className="eyebrow">APEGRV · OWNER BIOGRAPHY</p>
            <h1 id="owner-title">Built by<br /><em>Earl Chalifoux.</em></h1>
            <div className="owner-location">
              <MapPin size={16} aria-hidden="true" />
              <span>Canada</span>
            </div>
            <p className="owner-description">
              Project owner and builder of the Aldergrove Ape AI Ecosystem.
            </p>
            <p className="owner-note">
              A public introduction to the person behind the project. More biography details can be added in Earl’s own words.
            </p>
            <Link href="/" className="owner-project-link" data-testid="link-owner-project">
              Explore the project <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <div className="owner-footer-note">
          <span>OWNER & BUILDER</span>
          <span>ALDERGROVE APE · CANADA</span>
        </div>
      </main>
    </AppShell>
  );
}
