import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
const Ctx = createContext();
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const toast = useCallback((msg, type = 'ok') => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, msg, type }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="toasts" role="status">{list.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}{t.msg}</div>)}</div>
    </Ctx.Provider>
  );
}
