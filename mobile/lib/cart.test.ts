import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();
let currentUserId: string | null = null;

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      storage.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      storage.delete(key);
    })
  }
}));

vi.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: currentUserId ? { user: { id: currentUserId } } : null },
        error: null
      }))
    }
  })
}));

import { addToCart, clearCart, clearCartForUser, getCart, getCartStorageKey, resetCartCache } from "@/lib/cart";
import type { CartItem } from "@/lib/cart-state";

const itemA: CartItem = {
  offerId: "offer-a",
  productId: "product-a",
  name: "Item A",
  quantity: 1,
  options: { color: "black" },
  price: 1000
};

const itemB: CartItem = {
  offerId: "offer-b",
  productId: "product-b",
  name: "Item B",
  quantity: 2,
  options: { size: "L" },
  price: 2500
};

describe("account-scoped cart", () => {
  beforeEach(() => {
    storage.clear();
    currentUserId = null;
    resetCartCache();
  });

  it("uses distinct storage keys per user and a guest fallback", () => {
    expect(getCartStorageKey("user-1")).toBe("arownd:cart:user-1");
    expect(getCartStorageKey("user-2")).toBe("arownd:cart:user-2");
    expect(getCartStorageKey(null)).toBe("arownd:cart:guest");
    expect(getCartStorageKey("  ")).toBe("arownd:cart:guest");
  });

  it("isolates carts across account switches and sign-outs", async () => {
    currentUserId = "user-1";
    await addToCart(itemA);
    expect(await getCart()).toHaveLength(1);
    expect((await getCart())[0]?.offerId).toBe("offer-a");

    // Sign out clears in-memory cart and switches to guest scope.
    currentUserId = null;
    resetCartCache();
    expect(await getCart()).toEqual([]);

    // Switch to another user: user-1 items must never leak to user-2.
    currentUserId = "user-2";
    resetCartCache();
    expect(await getCart()).toEqual([]);
    await addToCart(itemB);
    expect((await getCart())[0]?.offerId).toBe("offer-b");

    // Switching back to user-1 restores only user-1's cart.
    currentUserId = "user-1";
    resetCartCache();
    const restored = await getCart();
    expect(restored).toHaveLength(1);
    expect(restored[0]?.offerId).toBe("offer-a");
  });

  it("never migrates legacy un-scoped global cart keys into user accounts", async () => {
    storage.set("arownd:cart", JSON.stringify([itemA]));
    storage.set("sooqy:bag", JSON.stringify([itemB]));

    currentUserId = "user-new";
    expect(await getCart()).toEqual([]);
  });

  it("serializes concurrent cart additions without losing items", async () => {
    currentUserId = "user-1";
    await Promise.all([addToCart(itemA), addToCart(itemB)]);
    const cart = await getCart();
    expect(cart.map((line) => line.offerId).sort()).toEqual(["offer-a", "offer-b"]);
  });

  it("clears only the active account cart", async () => {
    currentUserId = "user-1";
    await addToCart(itemA);
    currentUserId = "user-2";
    resetCartCache();
    await addToCart(itemB);

    await clearCart();
    expect(await getCart()).toEqual([]);

    currentUserId = "user-1";
    resetCartCache();
    expect((await getCart())[0]?.offerId).toBe("offer-a");
  });

  it("clears the ordering user's cart after the active account changes", async () => {
    currentUserId = "user-1";
    await addToCart(itemA);

    currentUserId = "user-2";
    resetCartCache();
    await addToCart(itemB);

    await clearCartForUser("user-1");
    expect((await getCart()).map((item) => item.offerId)).toEqual(["offer-b"]);

    currentUserId = "user-1";
    resetCartCache();
    expect(await getCart()).toEqual([]);
  });
});
