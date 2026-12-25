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
