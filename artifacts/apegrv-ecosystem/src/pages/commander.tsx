import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth, useClerk, useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Activity, ArrowRight, BarChart3, Clock3, KeyRound, LockKeyhole, MessageSquare, Send, ShieldCheck, Trash2, Repeat2 } from 'lucide-react';
import {
  getGetCommanderSessionQueryKey,
  getGetCommanderUsageQueryKey,
  getHealthCheckQueryKey,
  getListCommanderMessagesQueryKey,
  getListCommunityMessagesQueryKey,
  useCreateCommanderSession,
  useDeleteCommunityMessageAsOwner,
  useDeleteCommanderSession,
  useGetCommanderSession,
  useGetCommanderUsage,
  useHealthCheck,
  useListCommanderMessages,
  useSendCommanderChatMessage,
} from '@workspace/api-client-react';
import { AppShell } from '@/components/app-shell';

type TranscriptLine = { role: 'guide' | 'owner'; text: string };
const USAGE_DAYS = { days: 30 };

function prettyDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' }).format(date);
}

export default function CommanderPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const client = useQueryClient();
  const sessionQuery = useGetCommanderSession({ query: { queryKey: getGetCommanderSessionQueryKey(), enabled: isLoaded && !!isSignedIn } });
  const createSession = useCreateCommanderSession();
  const deleteSession = useDeleteCommanderSession();
  const [passphrase, setPassphrase] = useState('');
  const [loginError, setLoginError] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [transcript, setTranscript] = useState<TranscriptLine[]>([{ role: 'guide', text: 'Owner guide ready. Ask about the project hub, public community room, supplied market panel, or the Art Vault roadmap.' }]);
  const [chatError, setChatError] = useState('');
  const [moderationStatus, setModerationStatus] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const usageQuery = useGetCommanderUsage(USAGE_DAYS, { query: { queryKey: getGetCommanderUsageQueryKey(USAGE_DAYS), enabled: !!sessionQuery.data?.authenticated } });
  const ownerMessagesQuery = useListCommanderMessages({ query: { queryKey: getListCommanderMessagesQueryKey(), enabled: !!sessionQuery.data?.authenticated } });
  const deleteOwnerMessage = useDeleteCommunityMessageAsOwner();
  const chatMutation = useSendCommanderChatMessage();
  const health = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey(), refetchInterval: 60_000 } });

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcript, chatMutation.isPending]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError('');
    createSession.mutate({ data: { passphrase } }, {
      onSuccess: (session) => {
        setPassphrase('');
        if (session.authenticated) {
          void client.invalidateQueries({ queryKey: getGetCommanderSessionQueryKey() });
        } else {
          setLoginError('That passphrase was not accepted.');
        }
      },
      onError: () => setLoginError('Could not open the owner session. Check the passphrase and try again.'),
    });
  }

  function endSession() {
    deleteSession.mutate(undefined, {
      onSuccess: () => {
        setTranscript([{ role: 'guide', text: 'Owner guide ready. Ask about the project hub, public community room, supplied market panel, or the Art Vault roadmap.' }]);
        void client.invalidateQueries({ queryKey: getGetCommanderSessionQueryKey() });
        void client.invalidateQueries({ queryKey: getGetCommanderUsageQueryKey(USAGE_DAYS) });
        void client.invalidateQueries({ queryKey: getListCommanderMessagesQueryKey() });
      },
    });
  }

  function askGuide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = chatInput.trim();
    if (!message || chatMutation.isPending) return;
    setChatInput('');
    setChatError('');
    setTranscript((lines) => [...lines, { role: 'owner', text: message }]);
    chatMutation.mutate({ data: { message } }, {
      onSuccess: (response) => {
        setTranscript((lines) => [...lines, { role: 'guide', text: response.answer }]);
        if (response.stored) setChatError('The guide response indicated stored content. Please contact the project administrator before continuing.');
        void client.invalidateQueries({ queryKey: getGetCommanderUsageQueryKey(USAGE_DAYS) });
      },
      onError: () => setChatError('The local guide is unavailable right now. Your message remains only in this page memory.'),
    });
  }

  function moderate(messageId: string) {
    if (!window.confirm('Remove this public community message? This cannot be undone.')) return;
    setModerationStatus('');
    deleteOwnerMessage.mutate({ messageId }, {
      onSuccess: () => {
        setModerationStatus('Message removed from the public board.');
        void client.invalidateQueries({ queryKey: getListCommanderMessagesQueryKey() });
        void client.invalidateQueries({ queryKey: getListCommunityMessagesQueryKey() });
      },
      onError: () => setModerationStatus('Could not remove this message. Refresh the list and try again.'),
    });
  }

  if (!isLoaded) return <div className="full-screen-loading" data-testid="state-clerk-loading"><div className="loading-emblem" /><p>Preparing the secure cockpit…</p></div>;
  if (!isSignedIn) {
    return <AppShell><main className="commander-gate"><div className="gate-card"><span className="gate-symbol"><LockKeyhole size={24} /></span><p className="eyebrow">PRIVATE OWNER COCKPIT</p><h1>Two doors.<br /><em>One owner.</em></h1><p>Sign in to your Clerk account first. A second passphrase is required before owner tools appear.</p><Link className="gold-button" href="/sign-in" data-testid="link-commander-sign-in">Continue to sign in <ArrowRight size={15} /></Link><Link className="gate-back" href="/">Back to the public project <ArrowRight size={14} /></Link></div></main></AppShell>;
  }
  if (sessionQuery.isLoading) return <AppShell><main className="hub-page"><div className="commander-skeleton" data-testid="state-commander-loading"><span /><span /><span /></div></main></AppShell>;
  if (sessionQuery.isError) return <AppShell><main className="hub-page"><div className="board-state error-state" role="alert" data-testid="state-commander-session-error"><h2>Could not check owner access.</h2><p>Try the session check again. Clerk sign-in remains active.</p><button className="outline-button" onClick={() => void sessionQuery.refetch()} type="button" data-testid="button-retry-commander-session">Retry</button></div></main></AppShell>;

  const session = sessionQuery.data;
  if (!session?.configured) {
     return <AppShell><main className="commander-gate"><div className="gate-card" data-testid="state-commander-not-configured"><span className="gate-symbol muted"><KeyRound size={24} /></span><p className="eyebrow">SETUP NEEDED</p><h1>Not configured<br /><em>yet.</em></h1><p>The owner passphrase is not configured for this project. Add a new unique value to the APEGRV_CHAT_PASSWORD secret in Replit before using owner tools.</p><Link className="gate-back" href="/">Return to APEGRV <ArrowRight size={14} /></Link></div></main></AppShell>;
  }
  if (!session.authenticated) {
    return <AppShell><main className="commander-gate"><div className="gate-card"><span className="gate-symbol"><KeyRound size={24} /></span><p className="eyebrow">OWNER VERIFICATION</p><h1>Open the<br /><em>cockpit.</em></h1><p>Signed in as {user?.fullName || user?.username || 'your Clerk account'}. Enter the configured owner passphrase to continue.</p><form className="owner-login-form" onSubmit={(e) => void handleLogin(e)}><label htmlFor="owner-passphrase">Owner passphrase</label><input type="password" id="owner-passphrase" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} required minLength={1} maxLength={256} autoComplete="current-password" data-testid="input-owner-passphrase" /><button className="gold-button" type="submit" disabled={createSession.isPending || !passphrase} data-testid="button-owner-unlock">{createSession.isPending ? 'Checking…' : 'Unlock owner tools'} <ArrowRight size={15} /></button>{loginError && <p className="inline-status error" role="alert" data-testid="status-owner-login-error">{loginError}</p>}</form><button className="gate-back as-button" type="button" onClick={() => void signOut({ redirectUrl: `${import.meta.env.BASE_URL}` })} data-testid="button-sign-out-owner">Not you? Sign out</button></div></main></AppShell>;
  }

  const totals = usageQuery.data?.totals;
  const messages = ownerMessagesQuery.data?.messages ?? [];
  const statusLabel = health.isLoading ? 'Checking' : health.isError ? 'Unavailable' : health.data?.status || 'Online';

  return (
    <AppShell>
      <main className="commander-page">
        <div className="commander-topline">
          <div><p className="eyebrow">OWNER ACCESS · PRIVATE SESSION</p><h1>Commander <span>desk</span></h1><p className="commander-intro">A practical view of the project room. Counts are daily aggregates, not unique people or identities.</p></div>
          <div className="session-badge" data-testid="status-owner-session"><span /><div><strong>OWNER SESSION ACTIVE</strong><small>{session.expiresAt ? `Expires ${new Date(session.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Protected by Clerk + passphrase'}</small></div></div>
        </div>
        <section className="commander-metrics" aria-label="Thirty day activity totals">
          <div className="metric-head"><div><p className="eyebrow">ACTIVITY, NOT AUDIENCE</p><h2>Last 30 days</h2></div><button className="session-end" type="button" onClick={endSession} disabled={deleteSession.isPending} data-testid="button-close-owner-session">{deleteSession.isPending ? 'Closing…' : 'Lock cockpit'}</button></div>
          {usageQuery.isLoading ? <div className="commander-skeleton metrics-skeleton" data-testid="state-usage-loading"><span /><span /><span /></div> : usageQuery.isError ? <div className="inline-status error" role="alert" data-testid="state-usage-error">Usage totals unavailable. <button type="button" onClick={() => void usageQuery.refetch()} data-testid="button-retry-usage">Retry</button></div> : (
            <div className="activity-grid" data-testid="state-usage-summary">
              {[['App views', totals?.appViews ?? 0, Activity], ['Community opens', totals?.communityOpens ?? 0, MessageSquare], ['Community posts', totals?.communityPosts ?? 0, BarChart3], ['Owner guide asks', totals?.ownerChatMessages ?? 0, ShieldCheck], ['Payment confirmations', totals?.paymentConfirmations ?? 0, ShieldCheck], ['Payment failures', totals?.paymentFailures ?? 0, Activity], ['Quote requests', totals?.marketQuoteRequests ?? 0, BarChart3], ['Local simulations', totals?.marketSimulations ?? 0, Repeat2]].map(([label, value, Icon]) => {
                const MetricIcon = Icon as typeof Activity;
                return <article className="activity-metric" key={label as string}><span className="metric-icon"><MetricIcon size={17} /></span><strong>{Number(value).toLocaleString()}</strong><small>{label as string}</small></article>;
              })}
            </div>
          )}
          <p className="aggregate-note"><Clock3 size={14} /> Daily totals only. These counts do not identify unique people, accounts, or devices.</p>
          {!usageQuery.isLoading && !usageQuery.isError && (
            <div className="usage-daily-wrap" data-testid="state-usage-daily-aggregates">
              <p className="eyebrow">DAILY COUNTS · AGGREGATES ONLY</p>
              <div className="usage-daily-scroll">
                <table className="usage-daily-table">
                  <thead><tr><th scope="col">Date</th><th scope="col">App views</th><th scope="col">Room opens</th><th scope="col">Quotes</th><th scope="col">Simulations</th><th scope="col">Payments confirmed</th><th scope="col">Payment failures</th></tr></thead>
                  <tbody>
                    {(usageQuery.data?.records ?? []).slice(-7).reverse().map((day) => (
                      <tr key={day.date} data-testid={`row-usage-day-${day.date}`}>
                        <th scope="row">{prettyDate(day.date)}</th><td>{day.appViews}</td><td>{day.communityOpens}</td><td>{day.marketQuoteRequests}</td><td>{day.marketSimulations}</td><td>{day.paymentConfirmations}</td><td>{day.paymentFailures}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <div className="commander-columns">
          <section className="commander-panel owner-chat-panel">
            <div className="panel-title"><div><p className="eyebrow">LOCAL PROJECT GUIDE</p><h2>Owner notes</h2></div><span className="local-pill">LOCAL</span></div>
            <p className="panel-desc">Ask a project FAQ. Transcript stays in this page's memory and clears when you close or lock this cockpit. No external provider is used.</p>
            <div className="owner-chat-log" role="log" aria-live="polite" aria-label="Private project guide transcript" data-testid="owner-chat-transcript">
              {transcript.map((line, index) => <div className={`owner-chat-line ${line.role}`} key={`${line.role}-${index}`} data-testid={`owner-chat-line-${index}`}><span>{line.role === 'guide' ? 'GUIDE' : 'YOU'}</span><p>{line.text}</p></div>)}
              {chatMutation.isPending && <div className="owner-chat-line guide"><span>GUIDE</span><p className="typing-state">Checking local project notes…</p></div>}
              <div ref={chatEndRef} />
            </div>
            <form className="owner-chat-compose" onSubmit={askGuide}><label className="visually-hidden" htmlFor="owner-chat-input">Ask the local owner guide</label><input id="owner-chat-input" value={chatInput} maxLength={1200} onChange={(e) => setChatInput(e.target.value)} placeholder="Ask about the project…" data-testid="input-owner-chat" /><button type="submit" disabled={!chatInput.trim() || chatMutation.isPending} aria-label="Send to local guide" data-testid="button-send-owner-chat"><Send size={17} /></button></form>
            {chatError && <p className="inline-status" role="status" data-testid="status-owner-chat">{chatError}</p>}
            <p className="memory-note">No transcript history is saved. Daily usage counts include message totals only.</p>
          </section>

          <section className="commander-panel moderation-panel">
            <div className="panel-title"><div><p className="eyebrow">PUBLIC COMMUNITY</p><h2>Moderation queue</h2></div><span className="queue-count" data-testid="text-moderation-count">{messages.length}</span></div>
            <p className="panel-desc">Public posts remain visible until their author or the owner removes them.</p>
            {moderationStatus && <p className="inline-status" role="status" data-testid="status-moderation">{moderationStatus}</p>}
            {ownerMessagesQuery.isLoading ? <div className="message-skeleton" aria-label="Loading moderation messages" data-testid="state-moderation-loading"><span /><span /><span /></div> : ownerMessagesQuery.isError ? <div className="board-state error-state" role="alert" data-testid="state-moderation-error"><p>Could not load the public message queue.</p><button className="outline-button" type="button" onClick={() => void ownerMessagesQuery.refetch()} data-testid="button-retry-moderation">Retry</button></div> : messages.length === 0 ? <div className="moderation-empty" data-testid="state-moderation-empty"><span>Nothing to review</span><p>The community board is clear.</p></div> : <div className="moderation-list">{messages.map((message) => <article className="moderation-item" key={message.id} data-testid={`moderation-message-${message.id}`}><div className="message-meta"><strong>{message.displayName}</strong><time>{prettyDate(message.createdAt)}</time></div><p>{message.body}</p><button type="button" className="owner-remove" onClick={() => moderate(message.id)} disabled={deleteOwnerMessage.isPending} data-testid={`button-owner-remove-message-${message.id}`}><Trash2 size={14} /> Remove publicly</button></article>)}</div>}
            <Link href="/community" className="community-shortcut" data-testid="link-open-community">Open public room <ArrowRight size={14} /></Link>
          </section>
        </div>
        <div className="service-foot"><span><span className={`health-dot${health.isError ? ' offline' : ''}`} /> API {statusLabel}</span><span>Project hub · Edmonton</span></div>
      </main>
    </AppShell>
  );
}
