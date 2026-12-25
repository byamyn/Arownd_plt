export type MerchantAccessStatus =
  | "signed_out"
  | "no_store_access"
  | "merchant_setup_required"
  | "merchant_ready"
  | "inconsistent";

export type MerchantAccessInput = {
  roles: readonly string[];
  hasOwnedStore: boolean;
  hasTeamMembership?: boolean;
};

export function resolveMerchantAccessStatus(input: MerchantAccessInput): Exclude<MerchantAccessStatus, "signed_out"> {
  const hasMerchantRole = input.roles.includes("merchant");
  if (input.hasTeamMembership || (hasMerchantRole && input.hasOwnedStore)) return "merchant_ready";
  if (hasMerchantRole && !input.hasOwnedStore) return "merchant_setup_required";
  if (!hasMerchantRole && !input.hasOwnedStore) return "no_store_access";
  return "inconsistent";
}

export type StoreTeamMembershipSummary = {
  id: string;
  role: "owner" | "admin" | "staff";
};

/**
 * Owner rows are synchronized from stores.owner_id and must not independently
 * grant merchant capability. A merchant role plus an owned store is required
 * for owners; explicit admin/staff membership grants access to another store.
 */
export function hasNonOwnerTeamMembership(
  memberships: ReadonlyArray<{ store_id: string; role: "owner" | "admin" | "staff" }>,
  ownedStoreIds: ReadonlySet<string>
): boolean {
  return memberships.some((row) => !ownedStoreIds.has(row.store_id) && row.role !== "owner");
}

export function selectActiveStoreMembership<T extends StoreTeamMembershipSummary>(
  stores: readonly T[],
  preferredStoreId: string | null,
  ownedStoreId: string | null
): T | null {
  return stores.find((store) => store.id === preferredStoreId)
    ?? stores.find((store) => store.id === ownedStoreId)
    ?? stores[0]
    ?? null;
}
