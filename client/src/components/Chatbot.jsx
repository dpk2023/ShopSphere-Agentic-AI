import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send, Trash2, Bot } from 'lucide-react';

import {
  sendMessage,
  isMock,
  fetchTicketConversation
} from '../services/chatbotService.js';

import { useAuth } from '../context/AuthContext.jsx';

const LANGS = {
  en: 'English',
  hi: 'हिन्दी',
  hinglish: 'Hinglish'
};

const SUGGEST = [
  'Where is my order?',
  'Can I cancel my order?',
  'What is your refund policy?',
  'How can I return a product?',
  'Is this product available?',
  'I want to talk to customer support.'
];

const time = (t) =>
  new Date(t).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

const load = () => {
  try {
    return JSON.parse(localStorage.getItem('ss_chat')) || [];
  } catch {
    return [];
  }
};

export default function Chatbot() {

  const { user } = useAuth();

  const userId = user?._id || user?.id || user?.userId || 'guest';
  const ticketStorageKey = `ss_chat_ticket_${userId}`;

  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState(load);
  const [text, setText] = useState('');
  const [lang, setLang] = useState('en');
  const [typing, setTyping] = useState(false);
  const [ticketId, setTicketId] = useState(null);

  const end = useRef();

  // Clear chatbot conversation and disconnect the active ticket
  const clearChat = () => {
    setMsgs([]);
    setTicketId(null);
    setText('');

    localStorage.removeItem('ss_chat');
    localStorage.removeItem(ticketStorageKey);
  };

  // Load the active ticket for the current customer
  useEffect(() => {
    const savedTicketId = localStorage.getItem(ticketStorageKey);
    setTicketId(savedTicketId || null);
  }, [ticketStorageKey]);

  // Save chatbot messages and scroll to latest message
  useEffect(() => {
    localStorage.setItem('ss_chat', JSON.stringify(msgs));
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs, typing, open]);

  // Save ticket ID whenever a new support ticket is created
  useEffect(() => {
    if (ticketId) {
      localStorage.setItem(ticketStorageKey, ticketId);
    } else {
      localStorage.removeItem(ticketStorageKey);
    }
  }, [ticketId, ticketStorageKey]);

  // Send customer message
  const send = async (m) => {

    const message = (m ?? text).trim();

    if (!message || typing) return;

    const mine = {
      role: 'user',
      text: message,
      at: Date.now()
    };

    const history = [...msgs, mine];

    setMsgs(history);
    setText('');
    setTyping(true);

    try {

      const r = await sendMessage({
        message,
        language: lang,
        history,
        user,
        ticket_id: ticketId
      });

      // Save newly created ticket ID
      if (r.ticket_id) {
        setTicketId(r.ticket_id);
      }

      setMsgs((l) => [
        ...l,
        {
          role: 'bot',
          text: r.reply,
          at: Date.now(),
          mock: r.mock
        }
      ]);

    } catch (error) {

      console.error('Chatbot error:', error);

      setMsgs((l) => [
        ...l,
        {
          role: 'bot',
          text: 'I could not reach the support service. Please try again shortly.',
          at: Date.now(),
          error: true
        }
      ]);

    } finally {
      setTyping(false);
    }
  };

  // Fetch human support replies for the active ticket
  useEffect(() => {

    if (!open || !ticketId || !user) return;

    let cancelled = false;

    const syncReplies = async () => {

      try {

        const ticket = await fetchTicketConversation(ticketId);

        if (cancelled || !ticket || !Array.isArray(ticket.replies)) {
          return;
        }

        const staffReplies = ticket.replies.filter((reply) => {

          const sender = reply.sender;

          if (!sender) return false;

          const senderId =
            typeof sender === 'object'
              ? String(sender._id || sender.id || '')
              : String(sender);

          const senderRole =
            typeof sender === 'object'
              ? sender.role
              : null;

          if (senderId && senderId === String(userId)) {
            return false;
          }

          return (
            senderRole === 'admin' ||
            senderRole === 'support'
          );
        });

        if (!staffReplies.length) return;

        setMsgs((currentMessages) => {

          const existingIds = new Set(
            currentMessages
              .map((msg) => msg.ticketReplyId)
              .filter(Boolean)
          );

          const newMessages = staffReplies
            .filter((reply) => {
              const replyId = String(reply._id || '');
              return replyId && !existingIds.has(replyId);
            })
            .map((reply) => ({
              role: 'bot',
              text: reply.message,
              at: reply.createdAt
                ? new Date(reply.createdAt).getTime()
                : Date.now(),
              ticketReplyId: String(reply._id)
            }));

          if (!newMessages.length) {
            return currentMessages;
          }

          return [...currentMessages, ...newMessages];

        });

      } catch (error) {
        console.error('Ticket reply sync error:', error);
      }
    };

    syncReplies();

    const interval = setInterval(syncReplies, 4000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };

  }, [open, ticketId, user, userId]);

  return (
    <>
      {!open && (
        <button
          className="chat-fab"
          onClick={() => setOpen(true)}
          aria-label="Open AI support chat"
        >
          <MessageCircle size={24} />
          <span>Support</span>
        </button>
      )}

      {open && (
        <section className="chat" aria-label="AI customer support">

          <header>
            <Bot size={20} />

            <div>
              <strong>ShopSphere Support</strong>

              <small>
                {isMock
                  ? 'Mock mode: AI backend not connected'
                  : ticketId
                    ? 'Human support conversation active'
                    : 'Connected to AI backend'}
              </small>
            </div>

            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Language"
            >
              {Object.entries(LANGS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <button
              className="icon-btn"
              onClick={clearChat}
              aria-label="Clear conversation"
              title="Clear conversation"
            >
              <Trash2 size={16} />
            </button>

            <button
              className="icon-btn"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              <X size={18} />
            </button>
          </header>

          <div className="msgs">

            {!msgs.length && (
              <div className="hello">
                <p>Hi! Ask about orders, refunds or products.</p>

                <div className="chips">
                  {SUGGEST.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {msgs.map((m, i) => (
              <div
                key={m.ticketReplyId || i}
                className={`bub ${m.role} ${m.error ? 'err' : ''}`}
              >
                <p>{m.text}</p>

                <time>
                  {m.mock && 'Mock · '}
                  {time(m.at)}
                </time>
              </div>
            ))}

            {typing && (
              <div
                className="bub bot typing"
                aria-label="Assistant is typing"
              >
                <i />
                <i />
                <i />
              </div>
            )}

            <div ref={end} />

          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type your message"
              aria-label="Message"
            />

            <button
              className="btn"
              disabled={!text.trim() || typing}
              aria-label="Send"
            >
              <Send size={16} />
            </button>
          </form>

        </section>
      )}
    </>
  );
}
