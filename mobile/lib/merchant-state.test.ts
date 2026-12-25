import { describe, expect, it } from "vitest";
import { resolveMerchantAccessStatus, selectActiveStoreMembership } from "@/lib/merchant-state";

describe("resolveMerchantAccessStatus", () => {
  it("activates store capabilities when a merchant role and owned store exist", () => {
    expect(resolveMerchantAccessStatus({ roles: ["merchant"], hasOwnedStore: true })).toBe("merchant_ready");
  });

  it("keeps a single account in its default state without store capabilities", () => {
    expect(resolveMerchantAccessStatus({ roles: [], hasOwnedStore: false })).toBe("no_store_access");
  });

  it("allows a person to enter Studio through an explicit store team membership", () => {
    expect(resolveMerchantAccessStatus({
      roles: [],
      hasOwnedStore: false,
      hasTeamMembership: true
    })).toBe("merchant_ready");
  });

  it("identifies an incomplete store setup without granting store access", () => {
    expect(resolveMerchantAccessStatus({ roles: ["merchant"], hasOwnedStore: false })).toBe("merchant_setup_required");
  });
});

describe("selectActiveStoreMembership", () => {
  const stores = [
    { id: "store-owner", role: "owner" as const },
    { id: "store-staff", role: "staff" as const },
    { id: "store-admin", role: "admin" as const }
  ];

  it("uses the explicitly selected membership when it is still available", () => {
    expect(selectActiveStoreMembership(stores, "store-admin", "store-owner")?.id).toBe("store-admin");
  });

  it("falls back to the owned store when the saved selection is no longer available", () => {
    expect(selectActiveStoreMembership(stores, "removed-store", "store-owner")?.id).toBe("store-owner");
  });

  it("uses the first membership when no owned or preferred store exists", () => {
    expect(selectActiveStoreMembership(stores.slice(1), null, null)?.id).toBe("store-staff");
  });

  it("returns null when the account has no store memberships", () => {
    expect(selectActiveStoreMembership([], null, null)).toBeNull();
  });
});
