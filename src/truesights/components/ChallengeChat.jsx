import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import ModalPortal from './ModalPortal';
import { api, invalidate, keys, setQueryData } from '../data';
import { formatTime, timeAgo } from '../../revamp/lib/format';

const POLL_MS = 5000;
const MAX_LEN = 1000;

const dayLabel = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * Post-match message thread between the two players of a finished challenge.
 * Polls while open (and the tab is visible); the server marks it read.
 */
export default function ChallengeChat({ challenge, onClose, isMobile }) {
  const id = challenge.id;
  const peer = challenge.opponent;
  const [messages, setMessages] = useState(null);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const atBottom = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await api.challengeMessages(id);
      setMessages(res.messages || []);
      setError(null);
    } catch (e) {
      setError(e.message || "Couldn't load messages.");
    }
  }, [id]);

  // First load clears the card's unread dot.
  useEffect(() => {
    load().then(() => {
      setQueryData(keys.challenges(), (d) => d && { ...d, challenges: d.challenges.map((c) => (c.id === id && c.chat ? { ...c, chat: { ...c.chat, unread: false } } : c)) });
    });
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [id, load]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Stick to the newest message unless the reader scrolled up.
  useEffect(() => {
    const el = listRef.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await api.sendChallengeMessage(id, text);
      atBottom.current = true;
      setMessages((list) => [...(list || []), res.message]);
      setDraft('');
      setQueryData(keys.challenges(), (d) => d && {
        ...d,
        challenges: d.challenges.map((c) => (c.id === id ? { ...c, chat: { ...(c.chat || {}), open: true, count: (c.chat?.count || 0) + 1, lastAt: res.message.createdAt, lastFromMe: true, preview: text.slice(0, 120), unread: false } } : c))
      });
      invalidate(keys.challenges());
    } catch (e) {
      toast.error(e.message || "Couldn't send the message.");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  let lastDay = null;

  return (
    <ModalPortal isOpen={true} onClose={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: isMobile ? '95%' : '100%',
          maxWidth: '560px',
          height: isMobile ? '88vh' : '76vh',
          background: '#FFFFFF',
          borderRadius: isMobile ? '16px' : '20px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: 'var(--font-primary, "Plus Jakarta Sans", sans-serif)'
        }}
      >
        {/* Header */}
        <div style={{ padding: isMobile ? '14px 16px' : '16px 22px', background: '#0B3A6F', color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', background: '#FEE047', color: '#0B1A2B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '15px', flexShrink: 0, border: '2px solid rgba(255,255,255,0.4)' }}>
            {peer?.avatar ? <img src={peer.avatar} alt={peer.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (peer?.name || 'P').charAt(0)}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '15.5px', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{peer?.name || 'Your opponent'}</div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {challenge.topic}
              {challenge.outcome ? ` · ${challenge.outcome === 'victory' ? 'You won' : challenge.outcome === 'tie' ? 'Tie' : `${(peer?.name || 'Peer').split(' ')[0]} won`} ${challenge.userScore?.correct ?? 0}–${challenge.opponentScore?.correct ?? 0}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            style={{ background: 'rgba(255, 255, 255, 0.15)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', color: '#FFFFFF', cursor: 'pointer', fontSize: '14px', flexShrink: 0 }}
          >
            ✕
          </button>
        </div>

        {/* Messages */}
        <div ref={listRef} onScroll={onScroll} style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '14px 12px' : '18px 20px', background: '#FAF9F6', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {messages === null && !error && (
            <>
              <div className="skeleton-shimmer" style={{ height: '38px', width: '55%', borderRadius: '14px' }} />
              <div className="skeleton-shimmer" style={{ height: '38px', width: '45%', borderRadius: '14px', alignSelf: 'flex-end' }} />
            </>
          )}
          {error && messages === null && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '12px 14px', color: '#DC2626', fontSize: '12.5px', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <span>{error}</span>
              <button type="button" onClick={load} style={{ background: '#FFFFFF', border: '1px solid #FECACA', borderRadius: '6px', padding: '4px 10px', color: '#DC2626', fontWeight: 700, cursor: 'pointer' }}>Retry</button>
            </div>
          )}
          {messages && messages.length === 0 && (
            <div style={{ margin: 'auto', textAlign: 'center', color: '#64748B', maxWidth: '320px', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
              <div style={{ fontSize: '28px' }}>👋</div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0B1A2B' }}>Say hi to {(peer?.name || 'your opponent').split(' ')[0]}</div>
              <div style={{ fontSize: '12.5px', lineHeight: 1.5 }}>The quiz is over. Talk through the tricky questions, say good game, or set up a rematch.</div>
            </div>
          )}
          {(messages || []).map((m) => {
            const day = dayLabel(m.createdAt);
            const showDay = day !== lastDay;
            lastDay = day;
            return (
              <React.Fragment key={m.id}>
                {showDay && (
                  <div style={{ alignSelf: 'center', fontSize: '10.5px', fontWeight: 700, color: '#8A97A6', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '8px 0 4px' }}>{day}</div>
                )}
                <div style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '78%', display: 'flex', flexDirection: 'column', alignItems: m.mine ? 'flex-end' : 'flex-start' }}>
                  <div
                    style={{
                      background: m.mine ? '#0B3A6F' : '#FFFFFF',
                      color: m.mine ? '#FFFFFF' : '#0B1A2B',
                      border: m.mine ? 'none' : '1px solid #E2DDD3',
                      borderRadius: m.mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      padding: '8px 12px',
                      fontSize: '13px',
                      lineHeight: 1.45,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word'
                    }}
                  >
                    {m.text}
                  </div>
                  <span style={{ fontSize: '10px', color: '#94A3B8', marginTop: '2px' }} title={timeAgo(m.createdAt)}>{formatTime(m.createdAt)}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Composer */}
        <div style={{ borderTop: '1px solid #E2E8F0', padding: isMobile ? '10px 12px' : '12px 18px', display: 'flex', alignItems: 'flex-end', gap: '10px', background: '#FFFFFF', flexShrink: 0 }}>
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={MAX_LEN}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={`Message ${(peer?.name || 'your opponent').split(' ')[0]}…`}
            style={{ flex: 1, resize: 'none', minHeight: '40px', maxHeight: '120px', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '10px 12px', fontSize: '13px', fontFamily: 'inherit', color: '#0B1A2B', outline: 'none', boxSizing: 'border-box' }}
            onFocus={(e) => { e.target.style.borderColor = '#0B3A6F'; }}
            onBlur={(e) => { e.target.style.borderColor = '#CBD5E1'; }}
          />
          <button
            type="button"
            onClick={send}
            disabled={!draft.trim() || sending}
            style={{ height: '40px', padding: '0 18px', background: draft.trim() ? '#FEE047' : '#F1F5F9', color: draft.trim() ? '#0B1A2B' : '#94A3B8', border: 'none', borderRadius: '10px', fontSize: '12.5px', fontWeight: 800, cursor: draft.trim() && !sending ? 'pointer' : 'default', flexShrink: 0 }}
          >
            {sending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
