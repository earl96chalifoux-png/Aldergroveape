import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { ArrowDown, ArrowUpRight, MessageSquareText, Send, ShieldAlert, Trash2 } from 'lucide-react';
import {
  getListCommunityMessagesQueryKey,
  useCreateCommunityMessage,
  useDeleteOwnCommunityMessage,
  useListCommunityMessages,
  useRecordUsageEvent,
} from '@workspace/api-client-react';
import { AppShell } from '@/components/app-shell';

function prettyDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently' : new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

export default function CommunityPage() {
  const { isSignedIn } = useUser();
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [body, setBody] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const eventSent = useRef(false);
  const messagesQuery = useListCommunityMessages({ query: { queryKey: getListCommunityMessagesQueryKey(), refetchInterval: 30_000 } });
  const createMessage = useCreateCommunityMessage();
  const deleteOwnMessage = useDeleteOwnCommunityMessage();
  const recordEvent = useRecordUsageEvent();

  useEffect(() => {
    if (!eventSent.current) {
      eventSent.current = true;
      recordEvent.mutate({ data: { event: 'community_open' } });
    }
  }, [recordEvent.mutate]);

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    if (!isSignedIn) {
      setLocation('/sign-in');
      return;
    }
    const cleanName = displayName.trim();
    const cleanBody = body.trim();
    if (cleanName.length < 2 || cleanName.length > 24 || cleanBody.length < 1 || cleanBody.length > 500) return;
    createMessage.mutate({ data: { displayName: cleanName, body: cleanBody } }, {
      onSuccess: () => {
        setBody('');
        setNotice('Your note is now public in the community room.');
        void client.invalidateQueries({ queryKey: getListCommunityMessagesQueryKey() });
      },
      onError: () => setNotice('Could not publish right now. Please try again.'),
    });
  }

  function removeOwn(messageId: string) {
    setDeleteError('');
    if (!window.confirm('Remove this message? Only its author can remove it.')) return;
    deleteOwnMessage.mutate({ messageId }, {
      onSuccess: () => void client.invalidateQueries({ queryKey: getListCommunityMessagesQueryKey() }),
      onError: () => setDeleteError('This account could not remove that message. Authors can remove their own posts; the project owner can moderate any post.'),
    });
  }

  const messages = messagesQuery.data?.messages ?? [];

  return (
    <AppShell>
      <main className="hub-page community-page">
        <section className="community-banner">
          <div className="banner-image"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-snowy-community.webp`} alt="Aldergrove Ape winter artwork against an Edmonton skyline" /></div>
          <div className="banner-copy">
            <p className="eyebrow">PUBLIC COMMUNITY ROOM · EDMONTON, AB</p>
            <h1>Good ideas.<br /><em>Cold-weather grit.</em></h1>
            <p>Say hello, share a useful thought, or bring a little troop energy. This is a public board; keep it kind and keep personal details to yourself.</p>
            <a className="banner-jump" href="#message-board" data-testid="link-jump-to-board">Read the room <ArrowDown size={15} /></a>
          </div>
          <div className="banner-label">ALDERGROVE<br />APE · YEG</div>
        </section>

        <div className="community-content" id="message-board">
          <div className="board-heading">
            <div><p className="eyebrow">THE TROOP IS HERE</p><h2>Community notes <span>{messages.length.toString().padStart(2, '0')}</span></h2></div>
            <p>Visible to everyone. Stored until removed.</p>
          </div>
          <div className="board-layout">
            <aside className="compose-panel">
              <div className="compose-icon"><MessageSquareText size={21} /></div>
              <h3>Leave a note</h3>
              {isSignedIn ? (
                <form className="post-form" onSubmit={submitPost}>
                  <label htmlFor="community-display-name">Public alias</label>
                  <input id="community-display-name" value={displayName} maxLength={24} minLength={2} onChange={(e) => setDisplayName(e.target.value)} placeholder="Choose a public alias" required data-testid="input-community-display-name" />
                  <label htmlFor="community-message">Your message</label>
                  <textarea id="community-message" value={body} maxLength={500} onChange={(e) => setBody(e.target.value)} placeholder="A thought for the troop…" rows={5} required data-testid="input-community-message" />
                  <div className="compose-foot"><span>{body.length}/500</span><button className="gold-button" type="submit" disabled={createMessage.isPending || body.trim().length < 1 || displayName.trim().length < 2} data-testid="button-community-post">{createMessage.isPending ? 'Publishing…' : 'Post publicly'} <Send size={14} /></button></div>
                  <p className="privacy-copy"><ShieldAlert size={15} /> Posting is public. Do not share personal details, contact information, or anything you would not want permanently visible.</p>
                  {notice && <p className="inline-status" role="status" data-testid="status-community-post">{notice}</p>}
                </form>
              ) : (
                <div className="signin-prompt">
                  <p>Reading is open. Sign in with Clerk when you are ready to post publicly.</p>
                  <a className="gold-button" href="/sign-in" data-testid="link-community-sign-in">Sign in to post <ArrowUpRight size={14} /></a>
                  <small>Messages are public and remain here until removed.</small>
                </div>
              )}
            </aside>

            <section className="message-column" aria-label="Public messages">
              {deleteError && <div className="inline-status error" role="status" data-testid="status-message-delete">{deleteError}</div>}
              {messagesQuery.isLoading ? (
                <div className="message-skeleton" aria-label="Loading community messages" data-testid="state-community-loading"><span /><span /><span /></div>
              ) : messagesQuery.isError ? (
                <div className="board-state error-state" role="alert" data-testid="state-community-error"><h3>The board did not load.</h3><p>Try again in a moment. Your post will not be lost because it was not sent.</p><button className="outline-button" type="button" onClick={() => void messagesQuery.refetch()} data-testid="button-community-retry">Retry</button></div>
              ) : messages.length === 0 ? (
                <div className="board-state empty-state" data-testid="state-community-empty"><span className="empty-number">01</span><h3>First note is yours.</h3><p>Nothing has been posted yet. Add a welcome, a project question, or a good idea.</p></div>
              ) : (
                messages.map((message, index) => (
                  <article className="community-message" key={message.id} data-testid={`community-message-${message.id}`}>
                    <div className="message-avatar" aria-hidden="true">{message.displayName.slice(0, 1).toUpperCase()}</div>
                    <div className="message-body">
                      <div className="message-meta"><strong data-testid={`text-message-author-${message.id}`}>{message.displayName}</strong><time dateTime={message.createdAt}>{prettyDate(message.createdAt)}</time><span className="message-index">NOTE {String(messages.length - index).padStart(2, '0')}</span></div>
                      <p>{message.body}</p>
                      {message.canDelete && <button className="message-remove" type="button" onClick={() => removeOwn(message.id)} disabled={deleteOwnMessage.isPending} aria-label={`Remove your public message by ${message.displayName}`} data-testid={`button-delete-own-message-${message.id}`}><Trash2 size={14} /> Remove your post</button>}
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
          <p className="board-footnote">Be thoughtful. This is a public community board, not private support. Community posts are not a place to share personal or financial information.</p>
        </div>
      </main>
    </AppShell>
  );
}
