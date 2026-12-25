import { describe, expect, it } from "vitest";
import { hasNonOwnerTeamMembership, resolveMerchantAccessStatus, selectActiveStoreMembership } from "@/lib/merchant-state";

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

describe("hasNonOwnerTeamMembership", () => {
  it("does not treat a synchronized owner row as a collaborator capability", () => {
    expect(hasNonOwnerTeamMembership(
      [{ store_id: "owned-store", role: "owner" }],
      new Set(["owned-store"])
    )).toBe(false);
  });

  it("ignores an owner row when the store is not actually owned by the user", () => {
    expect(hasNonOwnerTeamMembership(
      [{ store_id: "other-store", role: "owner" }],
      new Set()
    )).toBe(false);
  });

  it("recognizes explicit admin and staff memberships on another person's store", () => {
    expect(hasNonOwnerTeamMembership(
      [
        { store_id: "owned-store", role: "owner" },
        { store_id: "team-store", role: "staff" }
      ],
      new Set(["owned-store"])
    )).toBe(true);
    expect(hasNonOwnerTeamMembership(
      [{ store_id: "team-store", role: "admin" }],
      new Set()
    )).toBe(true);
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
