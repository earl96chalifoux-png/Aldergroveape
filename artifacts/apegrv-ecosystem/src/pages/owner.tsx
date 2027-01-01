import { ArrowUpRight, Camera, MapPin } from 'lucide-react';
import { Link } from 'wouter';
import { AppShell } from '@/components/app-shell';

export default function OwnerPage() {
  return (
    <AppShell>
      <main className="owner-page" data-testid="page-owner">
        <section className="owner-hero" aria-labelledby="owner-title">
          <div className="owner-photo-column">
            <div
              className="owner-photo-slot"
              role="img"
              aria-label="Placeholder for Earl Chalifoux's portrait"
              data-testid="owner-photo-placeholder"
            >
              <div className="owner-photo-inner">
                <span className="owner-photo-spark" aria-hidden="true">✦</span>
                <Camera size={34} strokeWidth={1.5} aria-hidden="true" />
                <strong>Your portrait</strong>
                <span>Add a picture here when ready</span>
              </div>
            </div>
            <p className="owner-photo-caption">PROJECT OWNER · PHOTO SLOT</p>
          </div>

          <div className="owner-copy">
            <p className="eyebrow">APEGRV · ALDERGROVE APE</p>
            <h1 id="owner-title">Built by<br /><em>Earl Chalifoux.</em></h1>
            <div className="owner-location">
              <MapPin size={16} aria-hidden="true" />
              <span>Canada</span>
            </div>
            <p className="owner-description">
              Project owner and builder of the Aldergrove Ape AI Ecosystem.
            </p>
            <p className="owner-note">
              This page is ready for Earl’s photo and a personal introduction in his own words.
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
