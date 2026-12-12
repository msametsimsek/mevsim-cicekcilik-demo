import { useEffect, useState } from "react";

export type CartItem = { id: string; name: string; detail: string; price: number; qty: number; productKey?: string; sizeIndex?: number; note?: string };

const KEY = "florea-demo-cart-v2";
const lira = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
});
const whole = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});
export const format = (cents: number) =>
  cents % 100 ? lira.format(cents / 100) : whole.format(cents / 100);

// Sandboxed previews and some private modes refuse storage: the cart then lives in memory for this page.
let memory: CartItem[] = [];

export function readCart(): CartItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(items) ? items.filter((i: CartItem) => i && typeof i.id === "string" && typeof i.name === "string" && typeof i.detail === "string" && Number.isSafeInteger(i.price) && i.price >= 0 && Number.isInteger(i.qty) && i.qty >= 1 && i.qty <= 20) : [];
  } catch {
    return memory.map((item) => ({ ...item }));
  }
}

export function writeCart(items: CartItem[]) {
  memory = items.map((item) => ({ ...item }));
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Kept in memory above.
  }
  window.dispatchEvent(new Event("florea-cart"));
}

export function addToCart(item: Omit<CartItem, "qty">) {
  const items = readCart();
  const same = items.find((i) => i.id === item.id);
  if (same) same.qty = Math.min(20, same.qty + 1);
  else items.push({ ...item, qty: 1 });
  writeCart(items);
}

// The cart lives in localStorage, so it is read after mounting and kept in sync across components.
export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => {
    const sync = () => setItems(readCart());
    sync();
    window.addEventListener("florea-cart", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("florea-cart", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return items;
}

