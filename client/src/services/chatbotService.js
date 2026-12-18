
import axios from 'axios';
import api from './api.js';

// AI backend configuration
const MODE = import.meta.env.VITE_CHATBOT_MODE || 'mock';
const URL = import.meta.env.VITE_CHATBOT_URL || 'http://localhost:8000/chat';

export const isMock = MODE !== 'live';

const MOCK = {
  en: [
    [/where|track|status/i, 'Mock reply: Order Agent will check your order status.'],
    [/cancel/i, 'Mock reply: Order Agent will check cancellation eligibility.'],
    [/refund|return/i, 'Mock reply: Refund Agent will check your request.'],
    [/available|stock/i, 'Mock reply: Product Agent will check live stock.'],
    [/support|human|agent/i, 'Mock reply: Support Agent will help you.']
  ],
  hi: [
    [/./, 'मॉक उत्तर: AI बैकएंड जुड़ने के बाद यहाँ असली जवाब मिलेगा।']
  ],
  hinglish: [
    [/./, 'Mock reply: AI backend connect hone ke baad yahan asli jawab milega.']
  ]
};

export async function sendMessage({
  message,
  language,
  history,
  ticket_id
}) {

  if (isMock) {
    await new Promise((r) => setTimeout(r, 900));

    const hit = (MOCK[language] || MOCK.en).find(([re]) => re.test(message));

    return {
      reply: hit ? hit[1] : 'Mock reply: AI backend is not connected yet.',
      agent: 'mock',
      ticket_id: ticket_id || null,
      mock: true
    };
  }

  // Get authenticated customer's JWT
  const token = localStorage.getItem('ss_token');

  const { data } = await axios.post(
    URL,
    {
      message,
      language,
      ticket_id: ticket_id || null,
      history: (history || [])
        .slice(-10)
        .map(({ role, text }) => ({ role, text }))
    },
    {
      timeout: 30000,
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : {}
    }
  );

  return {
    reply: data.reply,
    agent: data.agent || null,
    ticket_id: data.ticket_id || ticket_id || null,
    mock: false
  };
}


// Fetch ticket details and replies from the MERN backend
export async function fetchTicketConversation(ticketId) {
  const { data } = await api.get(`/support/tickets/${ticketId}`);
  return data.ticket || data;
}
