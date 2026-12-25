import AsyncStorage from "@react-native-async-storage/async-storage";

import { addCartItem, EMPTY_CART, removeCartItem, sanitizeCart, setCartItemQuantity, type CartItem } from "@/lib/cart-state";
import { getSupabaseClient } from "@/lib/supabase";

export const CART_QUERY_KEY = ["customer-cart"] as const;
const STORAGE_KEY_PREFIX = "arownd:cart:";
const GUEST_STORAGE_KEY = "arownd:cart:guest";

let cachedCart: CartItem[] = EMPTY_CART;
let activeOwnerKey: string | null = null;
let initialized = false;
let cacheGeneration = 0;
let pendingWrite: Promise<void> = Promise.resolve();

export function getCartStorageKey(userId: string | null | undefined): string {
  const normalized = userId?.trim();
  return normalized ? STORAGE_KEY_PREFIX + normalized : GUEST_STORAGE_KEY;
}

async function resolveCartOwnerId(): Promise<string | null> {
  try {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) return null;
    return data.session?.user?.id ?? null;
  } catch (error) {
    if (error instanceof Error && error.message === "SUPABASE_CONFIG_MISSING") return null;
    return null;
  }
}

/**
 * Clears the in-memory cart snapshot so account switches and sign-outs never
 * display or overwrite another account's items.
 */
export function resetCartCache(): void {
  cacheGeneration += 1;
  cachedCart = EMPTY_CART;
  activeOwnerKey = null;
  initialized = false;
}

async function loadCartForOwner(ownerKey: string): Promise<CartItem[]> {
  if (initialized && activeOwnerKey === ownerKey) return cachedCart;
  const startGeneration = cacheGeneration;
  const raw = await AsyncStorage.getItem(ownerKey);
  let nextCart: CartItem[] = EMPTY_CART;
  if (raw) {
    try { nextCart = sanitizeCart(JSON.parse(raw) as unknown); }
    catch { nextCart = EMPTY_CART; }
  }
  if (startGeneration === cacheGeneration) {
    cachedCart = nextCart;
    activeOwnerKey = ownerKey;
    initialized = true;
  }
  return nextCart;
}

export async function getCart(): Promise<CartItem[]> {
  const ownerKey = getCartStorageKey(await resolveCartOwnerId());
  return loadCartForOwner(ownerKey);
}

async function mutateCartForOwner(
  ownerKey: string,
  updater: (current: CartItem[]) => CartItem[]
): Promise<CartItem[]> {
  const run = async (): Promise<CartItem[]> => {
    const startGeneration = cacheGeneration;
    const current = await loadCartForOwner(ownerKey);
    const next = updater(current);
    if (startGeneration === cacheGeneration && (activeOwnerKey === null || activeOwnerKey === ownerKey)) {
      cachedCart = next;
      activeOwnerKey = ownerKey;
      initialized = true;
    }
    await AsyncStorage.setItem(ownerKey, JSON.stringify(next));
    return next;
  };
  const operation = pendingWrite.catch(() => undefined).then(run);
  pendingWrite = operation.then(() => undefined, () => undefined);
  return operation;
}

async function mutateCart(updater: (current: CartItem[]) => CartItem[]): Promise<CartItem[]> {
  const ownerKey = getCartStorageKey(await resolveCartOwnerId());
  return mutateCartForOwner(ownerKey, updater);
}

/** Clear the cart belonging to the account that completed checkout, even if
 * the device has switched to another account while the request was pending. */
export async function clearCartForUser(userId: string): Promise<CartItem[]> {
  const normalizedUserId = userId.trim();
  if (!normalizedUserId) throw new Error("INVALID_CART_OWNER");
  return mutateCartForOwner(getCartStorageKey(normalizedUserId), () => EMPTY_CART);
}

export async function addToCart(item: CartItem): Promise<CartItem[]> {
  return mutateCart((current) => addCartItem(current, item));
}

export async function updateCartQuantity(lineKey: string, quantity: number): Promise<CartItem[]> {
  return mutateCart((current) => setCartItemQuantity(current, lineKey, quantity));
}

export async function removeFromCart(lineKey: string): Promise<CartItem[]> {
  return mutateCart((current) => removeCartItem(current, lineKey));
}

export async function clearCart(): Promise<CartItem[]> {
  return mutateCart(() => EMPTY_CART);
}
