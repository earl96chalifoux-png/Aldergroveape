import { useEffect, useRef } from 'react';
import { ClerkProvider, SignIn, SignUp, useAuth, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Redirect, Route, Router as WouterRouter, Switch, useLocation } from 'wouter';
import { useRecordUsageEvent } from '@workspace/api-client-react';
import HomePage from './App';
import { queryClient } from '@/lib/query-client';
import CommunityPage from '@/pages/community';
import CommanderPage from '@/pages/commander';
import PrivacyPage from '@/pages/privacy';
import MembershipPage from '@/pages/membership';
import PublicMemberPage from '@/pages/member-profile';
import NotFound from '@/pages/not-found';
import MarketPage from '@/pages/market';
import OwnerPage from '@/pages/owner';

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string) {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#c6a45a',
    colorForeground: '#342a43',
    colorMutedForeground: '#706879',
    colorDanger: '#a8443d',
    colorBackground: '#faf7ed',
    colorInput: '#fffdf7',
    colorInputForeground: '#342a43',
    colorNeutral: '#342a43',
    fontFamily: 'DM Sans, sans-serif',
    borderRadius: '0.7rem',
  },
  elements: {
    rootBox: { width: '100%', display: 'flex', justifyContent: 'center' },
    cardBox: { width: '440px', maxWidth: '100%', overflow: 'hidden', borderRadius: '1.1rem', background: '#faf7ed', boxShadow: '0 24px 75px rgba(23,17,42,.18)' },
    card: { background: 'transparent', boxShadow: 'none', border: '0' },
    footer: { background: 'transparent', boxShadow: 'none', border: '0' },
    headerTitle: { color: '#342a43', fontFamily: 'Space Grotesk, sans-serif', fontWeight: 700 },
    headerSubtitle: { color: '#706879' },
    socialButtonsBlockButtonText: { color: '#342a43', fontWeight: 600 },
    formFieldLabel: { color: '#50475a', fontWeight: 600 },
    footerActionLink: { color: '#536e60', fontWeight: 700 },
    footerActionText: { color: '#706879' },
    dividerText: { color: '#706879' },
    identityPreviewEditButton: { color: '#536e60' },
    formFieldSuccessText: { color: '#4c775f' },
    alertText: { color: '#342a43' },
    logoBox: { borderRadius: '0.7rem', overflow: 'hidden' },
    logoImage: { objectFit: 'cover' },
    socialButtonsBlockButton: { borderColor: '#d5c9b2', background: '#fffdf7', borderRadius: '0.65rem' },
    formButtonPrimary: { background: '#c6a45a', color: '#2c233c', fontWeight: 700 },
    formFieldInput: { color: '#342a43', background: '#fffdf7', borderColor: '#d5c9b2' },
    footerAction: { color: '#706879' },
    dividerLine: { background: '#ded4c1' },
    alert: { background: '#f6e9e2', color: '#342a43' },
    otpCodeFieldInput: { color: '#342a43', background: '#fffdf7' },
    formFieldRow: { color: '#50475a' },
    main: { color: '#342a43' },
  },
};

function AuthCacheInvalidator() {
  const { addListener } = useClerk();
  const client = useQueryClient();
  const previousUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (previousUserId.current !== undefined && previousUserId.current !== userId) client.clear();
      previousUserId.current = userId;
    });
    return unsubscribe;
  }, [addListener, client]);
  return null;
}

function UsageRecorder() {
  const record = useRecordUsageEvent();
  const didRecord = useRef(false);
  useEffect(() => {
    if (didRecord.current) return;
    didRecord.current = true;
    record.mutate({ data: { event: 'app_view' } });
  }, [record.mutate]);
  return null;
}

function HomeRedirect() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) return <Redirect to="/community" />;
  return <HomePage />;
}

function SignInPage() {
  return <div className="auth-screen"><div className="auth-backdrop"><div className="auth-art"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-ape-winter-coin.webp`} alt="Aldergrove Ape winter coin artwork" /></div><div className="auth-copy"><p className="eyebrow">EDMONTON BUILT · TROOP FIRST</p><h1>A place in<br /><em>the circle.</em></h1><p>Sign in to take part in the Aldergrove Ape community room.</p></div></div><div className="auth-card-wrap"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></div></div>;
}

function SignUpPage() {
  return <div className="auth-screen"><div className="auth-backdrop"><div className="auth-art"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-snowy-community.webp`} alt="Aldergrove Ape winter community artwork" /></div><div className="auth-copy"><p className="eyebrow">JOIN THE PUBLIC ROOM</p><h1>Make a little<br /><em>room for good.</em></h1><p>One sign-in for your own public notes and the growing Edmonton community.</p></div></div><div className="auth-card-wrap"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></div></div>;
}

function ClerkRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Welcome back to the troop', subtitle: 'Sign in to post in the public community room.' } },
        signUp: { start: { title: 'Join the APEGRV room', subtitle: 'Create an account to share a public note.' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <AuthCacheInvalidator />
        <UsageRecorder />
        <Switch>
          <Route path="/" component={HomeRedirect} />
          <Route path="/community" component={CommunityPage} />
          <Route path="/membership" component={MembershipPage} />
          <Route path="/members/:handle" component={PublicMemberPage} />
          <Route path="/commander" component={CommanderPage} />
          <Route path="/market" component={MarketPage} />
          <Route path="/owner" component={OwnerPage} />
          <Route path="/privacy" component={PrivacyPage} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route component={NotFound} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default function RouterApp() {
  return <WouterRouter base={basePath}><ClerkRoutes /></WouterRouter>;
}
