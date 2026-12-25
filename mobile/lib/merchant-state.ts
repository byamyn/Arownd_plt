export type MerchantAccessStatus =
  | "signed_out"
  | "personal"
  | "merchant_setup_required"
  | "merchant_ready"
  | "inconsistent";

export type MerchantAccessInput = {
  accountType: "personal" | "merchant";
  roles: readonly string[];
  hasOwnedStore: boolean;
  hasTeamMembership?: boolean;
};

export function resolveMerchantAccessStatus(input: MerchantAccessInput): Exclude<MerchantAccessStatus, "signed_out"> {
  const hasMerchantRole = input.roles.includes("merchant");
  if (input.hasTeamMembership || (input.accountType === "merchant" && hasMerchantRole && input.hasOwnedStore)) return "merchant_ready";
  if (input.accountType === "merchant" && hasMerchantRole && !input.hasOwnedStore) return "merchant_setup_required";
  if (input.accountType === "personal" && !hasMerchantRole && !input.hasOwnedStore) return "personal";
  return "inconsistent";
}

export type StoreTeamMembershipSummary = {
  id: string;
  role: "owner" | "admin" | "staff";
};

/**
 * Returns true only for explicit collaborator memberships (admin/staff) on stores
 * the user does not own. Owner rows inserted by the store-owner sync trigger
 * must never bypass the accountType + merchant role + owned store invariant.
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
