
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getMyTickets,
  getTicket,
  replyToTicket
} from '../services/orderService.js';

import { errMsg } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { Loading, Empty, MockBanner } from '../components/Loading.jsx';
import { Status } from './Orders.jsx';

export default function MyTickets() {
  const toast = useToast();

  const [tickets, setTickets] = useState(null);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const loadTickets = async () => {
    const result = await getMyTickets();
    setTickets(result);
  };

  useEffect(() => {
    loadTickets().catch((e) => toast(errMsg(e), 'err'));
  }, []);

  const openTicket = async (ticket) => {
    try {
      setDetailLoading(true);
      setSelected(null);

      const data = await getTicket(ticket.id);

      setSelected({
        ...data,
        id: String(data._id || data.id),
        replies: data.replies || []
      });
    } catch (e) {
      toast(errMsg(e), 'err');
    } finally {
      setDetailLoading(false);
    }
  };

  const sendReply = async (e) => {
    e.preventDefault();

    if (!message.trim()) {
      toast('Please enter a reply', 'err');
      return;
    }

    try {
      setSending(true);

      await replyToTicket(selected.id, message.trim());

      setMessage('');
      toast('Reply sent successfully');

      const data = await getTicket(selected.id);

      setSelected({
        ...data,
        id: String(data._id || data.id),
        replies: data.replies || []
      });

      await loadTickets();
    } catch (e) {
      toast(errMsg(e), 'err');
    } finally {
      setSending(false);
    }
  };

  if (!tickets) return <Loading />;

  return (
    <>
      <h1 className="h1">My Support Tickets</h1>

      <MockBanner show={tickets.mock} what="tickets" />

      <div className="row">
        <p className="muted">
          Track your support requests and communicate with our support team.
        </p>

        <Link to="/support">Raise New Ticket</Link>
      </div>

      {!tickets.data.length ? (
        <Empty
          title="No tickets yet"
          hint="You haven't raised any support tickets."
        />
      ) : (
        <div className="two wide">
          <div className="stack">
            {tickets.data.map((t) => (
              <div
                className="card"
                key={t.id}
                onClick={() => openTicket(t)}
                style={{ cursor: 'pointer' }}
              >
                <div className="row">
                  <h3>{t.subject}</h3>
                  <Status s={t.status} />
                </div>

                <p className="muted">
                  {t.category} · {t.priority} Priority
                </p>

                <p>{t.message}</p>

                <p className="hint">
                  Created: {t.createdAt || 'Date unavailable'}
                </p>

                <button
                  type="button"
                  onClick={() => openTicket(t)}
                >
                  View Conversation
                </button>
              </div>
            ))}
          </div>

          <div className="card">
            {detailLoading ? (
              <Loading />
            ) : selected ? (
              <>
                <h3>{selected.subject}</h3>

                <Status s={selected.status} />

                <p className="muted">
                  {selected.category} · {selected.priority} Priority
                </p>

                <h4>Original Request</h4>
                <p>{selected.message}</p>

                <hr />

                <h3>Conversation</h3>

                <div className="stack">
                  {(selected.replies || []).map((r, index) => (
                    <div className="card" key={r._id || index}>
                      <strong>
                        {r.sender?.name || 'User'}
                        {r.sender?.role
                          ? ` (${r.sender.role})`
                          : ''}
                      </strong>

                      <p>{r.message}</p>

                      <small className="muted">
                        {r.createdAt
                          ? new Date(r.createdAt).toLocaleString('en-IN')
                          : ''}
                      </small>
                    </div>
                  ))}

                  {!selected.replies?.length && (
                    <p className="hint">
                      No replies yet. Our support team will respond here.
                    </p>
                  )}
                </div>

                {['Resolved', 'Closed'].includes(selected.status) ? (
                  <p className="hint">
                    This ticket is {selected.status.toLowerCase()}.
                    Replies are disabled.
                  </p>
                ) : (
                  <form onSubmit={sendReply}>
                    <label>
                      Reply to support team

                      <textarea
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Type your message..."
                      />
                    </label>

                    <button type="submit" disabled={sending}>
                      {sending ? 'Sending...' : 'Send Reply'}
                    </button>
                  </form>
                )}
              </>
            ) : (
              <p className="hint">
                Select a ticket to view its conversation.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
