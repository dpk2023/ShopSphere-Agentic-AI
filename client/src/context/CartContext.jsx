
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

const Ctx = createContext();

export const useCart = () => useContext(Ctx);

export function CartProvider({ children }) {
  const { user } = useAuth();

  const userKey = user
    ? String(user._id || user.id || user.email)
    : null;

  const [cartState, setCartState] = useState({
    owner: null,
    items: []
  });

  const items = cartState.owner === userKey ? cartState.items : [];

  useEffect(() => {
    if (!userKey) {
      setCartState({ owner: null, items: [] });
      return;
    }

    let saved = [];

    try {
      saved = JSON.parse(
        localStorage.getItem(`ss_cart_${userKey}`)
      ) || [];
    } catch {
      saved = [];
    }

    setCartState({
      owner: userKey,
      items: saved
    });
  }, [userKey]);

  useEffect(() => {
    if (!userKey || cartState.owner !== userKey) return;

    localStorage.setItem(
      `ss_cart_${userKey}`,
      JSON.stringify(cartState.items)
    );
  }, [cartState, userKey]);

  const updateItems = (callback) => {
    if (!userKey || cartState.owner !== userKey) return;

    setCartState((prev) => ({
      ...prev,
      items: callback(prev.items)
    }));
  };

  const add = (p, qty = 1) => {
    if (!userKey || cartState.owner !== userKey) return false;

    updateItems((list) => {
      const found = list.find((i) => i.id === p.id);
      const max = p.stock || 99;

      return found
        ? list.map((i) =>
            i.id === p.id
              ? { ...i, qty: Math.min(i.qty + qty, max) }
              : i
          )
        : [
            ...list,
            {
              id: p.id,
              name: p.name,
              price: p.price,
              emoji: p.emoji,
              stock: p.stock,
              qty: Math.min(qty, max)
            }
          ];
    });

    return true;
  };

  const setQty = (id, qty) => {
    updateItems((list) =>
      list.map((i) =>
        i.id === id
          ? { ...i, qty: Math.max(1, Math.min(qty, i.stock || 99)) }
          : i
      )
    );
  };

  const remove = (id) => {
    updateItems((list) => list.filter((i) => i.id !== id));
  };

  const clear = () => updateItems(() => []);

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.qty, 0),
    [items]
  );

  const count = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <Ctx.Provider value={{
      items,
      add,
      setQty,
      remove,
      clear,
      subtotal,
      count
    }}>
      {children}
    </Ctx.Provider>
  );
}
