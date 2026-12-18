
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createTicket } from '../services/orderService.js';
import { errMsg } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';

export default function Support() {
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    subject: '',
    category: 'General',
    priority: 'Medium',
    message: ''
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.subject.trim() || !form.message.trim()) {
      toast('Please fill all required fields', 'err');
      return;
    }

    try {
      setLoading(true);

      await createTicket(form);

      toast('Support ticket created successfully!');
      setForm({
        subject: '',
        category: 'General',
        priority: 'Medium',
        message: ''
      });

      navigate('/my-tickets');
    } catch (error) {
      toast(errMsg(error), 'err');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 className="h1">Customer Support</h1>

      <div className="card">
        <h3>Raise a Support Ticket</h3>
        <p className="muted">
          Having an issue? Tell us about it and our support team
          will help you.
        </p>

        <form onSubmit={handleSubmit}>
          <label>
            Subject
            <input
              name="subject"
              value={form.subject}
              onChange={handleChange}
              placeholder="Enter your issue"
              required
            />
          </label>

          <label>
            Category
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
            >
              <option value="General">General</option>
              <option value="Order">Order</option>
              <option value="Payment">Payment</option>
              <option value="Delivery">Delivery</option>
              <option value="Product">Product</option>
              <option value="Refund">Refund</option>
            </select>
          </label>

          <label>
            Priority
            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </label>

          <label>
            Describe your issue
            <textarea
              name="message"
              value={form.message}
              onChange={handleChange}
              placeholder="Explain your problem in detail..."
              rows={5}
              required
            />
          </label>

          <button type="submit" disabled={loading}>
            {loading ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>

        <p className="hint">
          Want to check an existing ticket?{' '}
          <Link to="/my-tickets">View My Tickets</Link>
        </p>
      </div>
    </>
  );
}
