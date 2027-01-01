import { useState, type ReactNode } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { useDeleteCommanderSession } from '@workspace/api-client-react';
import { Link, useLocation } from 'wouter';
import { ArrowUpRight, BarChart3, Menu, Shield, UserRound, X } from 'lucide-react';

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const { isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const deleteCommanderSession = useDeleteCommanderSession();
  const [location] = useLocation();
  const initials = (user?.fullName || user?.username || 'A').slice(0, 1).toUpperCase();

  function closeSessionAndSignOut() {
    setSignOutError('');
    deleteCommanderSession.mutate(undefined, {
      onSuccess: () => void signOut({ redirectUrl: `${import.meta.env.BASE_URL}` }),
      onError: () => setSignOutError('Could not close the private session. Retry before signing out.'),
    });
  }

  return (
    <div className="hub-shell">
      <header className="hub-header">
        <Link href="/" className="hub-brand" aria-label="APEGRV home" data-testid="link-hub-home">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" />
          <span><strong>APEGRV</strong><small>ALDERGROVE APE · YEG</small></span>
        </Link>
        <button className="hub-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} data-testid="button-hub-menu">
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={`hub-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
          <Link href="/" onClick={() => setMenuOpen(false)} className={location === '/' ? 'active' : ''} data-testid="link-nav-home">The project</Link>
          <Link href="/community" onClick={() => setMenuOpen(false)} className={location === '/community' ? 'active' : ''} data-testid="link-nav-community">Community room</Link>
          <Link href="/market" onClick={() => setMenuOpen(false)} className={location === '/market' ? 'active' : ''} data-testid="link-nav-market"><BarChart3 size={14} /> Market desk</Link>
          <Link href="/membership" onClick={() => setMenuOpen(false)} className={location === '/membership' ? 'active' : ''} data-testid="link-nav-membership"><UserRound size={14} /> Membership</Link>
          <Link href="/owner" onClick={() => setMenuOpen(false)} className={location === '/owner' ? 'active' : ''} data-testid="link-nav-owner">Owner &amp; builder</Link>
          <Link href="/commander" onClick={() => setMenuOpen(false)} className={location === '/commander' ? 'active' : ''} data-testid="link-nav-commander"><Shield size={14} /> Commander</Link>
        </nav>
        <div className="hub-account">
          {isSignedIn ? (
            <>
              <span className="hub-avatar" aria-label={`Signed in as ${user?.fullName || 'member'}`}>{initials}</span>
              <button className="text-action" type="button" onClick={closeSessionAndSignOut} disabled={deleteCommanderSession.isPending} data-testid="button-sign-out">{deleteCommanderSession.isPending ? 'Locking…' : 'Sign out'}</button>
              {signOutError && <span className="signout-error" role="alert" data-testid="status-sign-out-error">{signOutError}</span>}
            </>
          ) : (
            <Link className="hub-signin" href="/sign-in" data-testid="link-sign-in">Sign in <ArrowUpRight size={14} /></Link>
          )}
        </div>
      </header>
      {children}
      <footer className="hub-footer">
        <Link href="/" className="footer-mark"><img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" /> APEGRV</Link>
        <span>EDMONTON, ALBERTA · COMMUNITY FIRST</span>
        <Link href="/privacy" className="footer-privacy" data-testid="link-privacy-notes">Privacy notes</Link>
        <span>Project information only</span>
      </footer>
    </div>
  );
}
