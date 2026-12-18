
import { useEffect, useState } from "react";
import {
  getTickets,
  getTicket,
  updateTicket,
  replyToTicket
} from "../services/orderService.js";
import { errMsg } from "../services/api.js";
import { useToast } from "../context/ToastContext.jsx";
import { Loading, Empty, MockBanner } from "../components/Loading.jsx";
import { Status } from "./Orders.jsx";

const STATUSES = ["Open", "In Progress", "Resolved", "Closed"];

export default function SupportTickets() {
  const toast = useToast();

  const [s, setS] = useState(null);
  const [sel, setSel] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const load = async () => {
    const result = await getTickets();
    setS(result);
  };

  useEffect(() => {
    load().catch((e) => toast(errMsg(e), "err"));
  }, []);

  const selectTicket = async (ticket) => {
    try {
      setLoading(true);
      setSel(null);

      const data = await getTicket(ticket.id);

      setSel({
        ...data,
        id: String(data._id || data.id),
        customerName: data.user?.name || ticket.customerName,
        email: data.user?.email || ticket.email,
        replies: data.replies || []
      });
    } catch (e) {
      toast(errMsg(e), "err");
    } finally {
      setLoading(false);
    }
  };

  const change = async (status) => {
    try {
      await updateTicket(sel.id, status);

      toast("Ticket updated");

      await load();
      await selectTicket({ ...sel, status });
    } catch (e) {
      toast(errMsg(e), "err");
    }
  };

  const sendReply = async (e) => {
    e.preventDefault();

    if (!message.trim()) {
      toast("Please enter a reply", "err");
      return;
    }

    try {
      setSending(true);

      await replyToTicket(sel.id, message.trim());

      setMessage("");
      toast("Reply sent successfully");

      await load();
      await selectTicket(sel);
    } catch (e) {
      toast(errMsg(e), "err");
    } finally {
      setSending(false);
    }
  };

  if (!s) return <Loading />;

  return (
    <>
      <h1 className="h1">Support tickets</h1>

      <MockBanner show={s.mock} what="tickets" />

      {!s.data.length ? (
        <Empty
          title="No tickets"
          hint="Tickets created by customers or the AI assistant will show up here."
        />
      ) : (
        <div className="two wide">
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Subject</th>
                  <th>Customer</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {s.data.map((t) => (
                  <tr
                    key={t.id}
                    className={sel?.id === t.id ? "sel" : ""}
                    onClick={() => selectTicket(t)}
                  >
                    <td>{t.id}</td>
                    <td>{t.subject}</td>
                    <td>{t.customerName}</td>
                    <td>
                      <Status s={t.priority} />
                    </td>
                    <td>
                      <Status s={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            {loading ? (
              <Loading />
            ) : sel ? (
              <>
                <h3>{sel.subject}</h3>

                <p className="muted">
                  {sel.customerName} · {sel.email} · {sel.createdAt}
                </p>

                <p>{sel.message}</p>

                <label>
                  Status
                  <select
                    value={sel.status}
                    onChange={(e) => change(e.target.value)}
                  >
                    {STATUSES.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>

                <hr />

                <h3>Conversation</h3>

                <div className="stack">
                  {(sel.replies || []).map((r, index) => (
                    <div className="card" key={r._id || index}>
                      <strong>
                        {r.sender?.name || "User"}
                        {r.sender?.role
                          ? ` (${r.sender.role})`
                          : ""}
                      </strong>

                      <p>{r.message}</p>

                      <small className="muted">
                        {r.createdAt
                          ? new Date(r.createdAt).toLocaleString("en-IN")
                          : ""}
                      </small>
                    </div>
                  ))}

                  {!sel.replies?.length && (
                    <p className="hint">
                      No replies yet. Start the conversation.
                    </p>
                  )}
                </div>

                {["Resolved", "Closed"].includes(sel.status) ? (
                  <p className="hint">
                    This ticket is {sel.status.toLowerCase()}. Replies are disabled.
                  </p>
                ) : (
                  <form onSubmit={sendReply}>
                    <label>
                      Reply to customer
                      <textarea
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Type your response..."
                      />
                    </label>

                    <button type="submit" disabled={sending}>
                      {sending ? "Sending..." : "Send Reply"}
                    </button>
                  </form>
                )}
              </>
            ) : (
              <p className="hint">
                Select a ticket to see its details and conversation.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
