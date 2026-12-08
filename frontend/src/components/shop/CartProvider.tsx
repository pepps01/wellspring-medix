"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type CartLines = Record<string, number>;

type CartContextValue = {
  lines: CartLines;
  count: number;
  add: (productId: string) => void;
  decrement: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
// v2: lines are keyed by product SKU from the API (v1 used sample IDs).
const STORAGE_KEY = "wm-cart-v2";

/**
 * Client-side cart for guests. Persisted in localStorage as a convenience
 * only; once checkout exists the server cart becomes the source of truth.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLines>({});

  // Restore after mount so server and first client render match.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from storage
      if (saved) setLines(JSON.parse(saved) as CartLines);
    } catch {
      /* storage unavailable or corrupt: start empty */
    }
  }, []);

  const persist = useCallback((next: CartLines) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    return next;
  }, []);

  const add = useCallback(
    (id: string) => setLines((prev) => persist({ ...prev, [id]: (prev[id] ?? 0) + 1 })),
    [persist],
  );

  const decrement = useCallback(
    (id: string) =>
      setLines((prev) => {
        const next = { ...prev };
        if ((next[id] ?? 0) <= 1) delete next[id];
        else next[id] -= 1;
        return persist(next);
      }),
    [persist],
  );

  const clear = useCallback(() => setLines(persist({})), [persist]);

  const value = useMemo(
    () => ({
      lines,
      count: Object.values(lines).reduce((sum, qty) => sum + qty, 0),
      add,
      decrement,
      clear,
    }),
    [lines, add, decrement, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
