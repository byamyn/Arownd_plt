import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";

import { getSupabaseClient } from "@/lib/supabase";
import { assertActionRateLimit } from "@/lib/action-rate-limit";
import { fetchMerchantOrderCompletionData } from "@/lib/order-completion";
import { fetchMyAccountRegionLevels, normalizePhoneForCallingCode } from "@/lib/country-regions";
import { createStoreSlug, merchantStoreSchema, type MerchantStoreFormValues } from "@/lib/merchant-validation";
import {
  groupMerchantOrderRows,
  type MerchantOrderRow
} from "@/lib/merchant-dashboard-state";
import {
  resolveMerchantAccessStatus,
  selectActiveStoreMembership,
  type MerchantAccessStatus
} from "@/lib/merchant-state";

const AccountTypeSchema = z.enum(["personal", "merchant"]);
const RoleRowsSchema = z.array(z.object({ role: z.string() }).passthrough());
const OwnedStoreSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string()
}).passthrough();

export type MerchantAccess = {
  userId: string;
  status: Exclude<MerchantAccessStatus, "signed_out">;
  store: { id: string; name: string; slug: string } | null;
  stores: Array<{ id: string; name: string; slug: string; role: "owner" | "admin" | "staff" }>;
  teamRole: "owner" | "admin" | "staff" | null;
};

export async function fetchMerchantSignupBusinessName(): Promise<string | null> {
  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error) throw error;
  const metadata = data.user?.user_metadata as Record<string, unknown> | undefined;
  const businessName = metadata?.business_name;
  if (typeof businessName !== "string") return null;
  const normalized = businessName.trim();
  return normalized.length > 0 ? normalized.slice(0, 100) : null;
}

const ACTIVE_MERCHANT_STORE_KEY = "arownd.active-merchant-store";

export async function setActiveMerchantStoreId(storeId: string | null): Promise<void> {
  if (storeId) await AsyncStorage.setItem(ACTIVE_MERCHANT_STORE_KEY, storeId);
  else await AsyncStorage.removeItem(ACTIVE_MERCHANT_STORE_KEY);
}

export async function fetchMerchantAccess(signal?: AbortSignal): Promise<MerchantAccess | null> {
  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) return null;

  const userId = authData.user.id;
  let accountTypeRequest = client.rpc("get_my_account_type");
  let rolesRequest = client.from("user_roles").select("role").eq("user_id", userId);
  let storeRequest = client.from("stores").select("id, name, slug").eq("owner_id", userId).order("created_at", { ascending: true });
  let profileCountryRequest = client.from("profiles").select("country_code").eq("user_id", userId);
  let capabilityRequest = client
    .from("user_capabilities")
    .select("capability, status, country_code")
    .eq("user_id", userId)
    .eq("capability", "manage_store");
  let membershipRequest = client
    .from("store_team_members")
    .select("store_id, role, store:stores!inner(id, name, slug)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (signal) {
    accountTypeRequest = accountTypeRequest.abortSignal(signal);
    rolesRequest = rolesRequest.abortSignal(signal);
    storeRequest = storeRequest.abortSignal(signal);
    profileCountryRequest = profileCountryRequest.abortSignal(signal);
    capabilityRequest = capabilityRequest.abortSignal(signal);
    membershipRequest = membershipRequest.abortSignal(signal);
  }

  const [accountTypeResult, rolesResult, storeResult, profileCountryResult, capabilityResult, membershipResult] = await Promise.all([
    accountTypeRequest,
    rolesRequest,
    storeRequest,
    profileCountryRequest.maybeSingle(),
    capabilityRequest,
    membershipRequest
  ]);

  if (accountTypeResult.error) throw accountTypeResult.error;
  if (rolesResult.error) throw rolesResult.error;
  if (storeResult.error) throw storeResult.error;
  if (profileCountryResult.error) throw profileCountryResult.error;
  if (capabilityResult.error) throw capabilityResult.error;
  if (membershipResult.error) throw membershipResult.error;

  const accountType = AccountTypeSchema.parse(accountTypeResult.data as unknown);
  const profileCountry = z.object({ country_code: z.string().length(2) }).nullable().parse(profileCountryResult.data as unknown);
  const capabilityRows = z.array(z.object({
    capability: z.literal("manage_store"),
    status: z.enum(["setup_required", "active", "pending_review", "suspended", "rejected", "unavailable"]),
    country_code: z.string().length(2)
  })).parse(capabilityResult.data as unknown);
  const storeCapability = capabilityRows.find((row) => row.country_code === profileCountry?.country_code);
  const roles = RoleRowsSchema.parse(rolesResult.data as unknown).map((row) => row.role);
  const membershipRows = z.array(z.object({
    store_id: z.string().uuid(),
    role: z.enum(["owner", "admin", "staff"]),
    store: OwnedStoreSchema
  })).parse(membershipResult.data as unknown);
  const ownedStores = OwnedStoreSchema.array().parse(storeResult.data as unknown);
  const ownedStoreIds = new Set(ownedStores.map((ownedStore) => ownedStore.id));
  const storeMemberships = membershipRows.map((row) => ({
    ...row.store,
    role: ownedStoreIds.has(row.store_id) ? "owner" as const : row.role
  }));
  for (const ownedStore of ownedStores) {
    if (!storeMemberships.some((item) => item.id === ownedStore.id)) {
      storeMemberships.unshift({ ...ownedStore, role: "owner" as const });
    }
  }
  const stores = Array.from(new Map(storeMemberships.map((item) => [item.id, item])).values());
  const preferredStoreId = await AsyncStorage.getItem(ACTIVE_MERCHANT_STORE_KEY);
  const selectedStore = selectActiveStoreMembership(
    stores,
    preferredStoreId,
    ownedStores[0]?.id ?? null
  );
  const store = selectedStore
    ? { id: selectedStore.id, name: selectedStore.name, slug: selectedStore.slug }
    : null;

  const status = resolveMerchantAccessStatus({
    accountType,
    roles,
    hasOwnedStore: ownedStores.length > 0,
    hasTeamMembership: membershipRows.length > 0,
    hasActiveStoreCapability: storeCapability?.status === "active",
    hasStoreSetupCapability: storeCapability?.status === "setup_required"
  });

  return {
    userId,
    status,
    store,
    stores,
    teamRole: selectedStore?.role ?? null
  };
}

const MerchantCategorySchema = z.object({
  id: z.string(),
  parent_id: z.string().nullable(),
  label_ar: z.string(),
  emoji: z.string().default("🛍️")
}).passthrough();

export type MerchantCategory = {
  id: string;
  parentId: string | null;
  label: string;
  emoji: string;
};

export async function fetchMerchantCategories(signal?: AbortSignal): Promise<MerchantCategory[]> {
  let request = getSupabaseClient()
    .from("categories")
    .select("id, parent_id, label_ar, emoji")
    .eq("is_active", true)
    .is("parent_id", null)
    .order("sort_order");
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;

  if (error) throw error;

  return MerchantCategorySchema.array().parse(data as unknown).map((category) => ({
    id: category.id,
    parentId: category.parent_id,
    label: category.label_ar,
    emoji: category.emoji
  }));
}

export async function createMerchantStore(
  input: MerchantStoreFormValues
): Promise<string> {
  assertActionRateLimit("merchant:create-store", 30_000);
  const values = merchantStoreSchema.parse(input);
  if (values.regionId === null) throw new Error("merchantValidationPrimaryRegion");
  const regionContext = await fetchMyAccountRegionLevels();
  if (regionContext.levels[1]?.is_required && values.secondaryRegionId === null) {
    throw new Error("secondary_region_required");
  }
  const phone = normalizePhoneForCallingCode(values.phone, regionContext.callingCode);

  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("not_authenticated");

  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, "0");
  const { data, error } = await client.rpc("create_my_store_for_account", {
    _store_name: values.storeName,
    _slug: createStoreSlug(values.storeName, suffix),
    _phone: phone,
    _whatsapp: null,
    _region_id: values.regionId,
    _secondary_region_id: values.secondaryRegionId,
    _commune: values.commune,
    _address_line: values.addressLine,
    _latitude: null,
    _longitude: null,
    _opening_hours: {
      open: values.open,
      close: values.close,
      closed_days: []
    },
    _category: values.category?.trim() || null,
    _subcategories: []
  });

  if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
  return z.string().uuid().parse(data as unknown);
}


const MerchantDashboardStoreSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  phone: z.string().nullable(),
  commune: z.string().nullable(),
  logo_url: z.string().nullable(),
  is_verified: z.boolean(),
  rating: z.preprocess(
    (value: unknown) => value === null || value === undefined ? null : Number(value),
    z.number().nullable()
  )
}).passthrough();

const MerchantDashboardOrderItemSchema = z.object({
  id: z.string().uuid(),
  store_id: z.string().uuid(),
  merchant_archived_at: z.string().nullable(),
  product_name: z.string().nullable(),
  quantity: z.coerce.number()
}).passthrough();

const MerchantDashboardOrderRowSchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
  subtotal: z.coerce.number(),
  shipping_fee: z.coerce.number().default(0),
  quoted_at: z.string().nullable().default(null),
  created_at: z.string(),
  order: z.object({
    id: z.string().uuid(),
    status: z.string(),
    full_name: z.string().nullable(),
    commune: z.string().nullable(),
    delivery_type: z.string(),
    created_at: z.string(),
    country_code: z.string().length(2),
    currency_code: z.string().length(3),
    region: z.object({ name_ar: z.string(), name_fr: z.string().nullable(), name_en: z.string().nullable() }).nullable(),
    secondary_region: z.object({ name_ar: z.string(), name_fr: z.string().nullable(), name_en: z.string().nullable() }).nullable(),
    wilaya: z.object({ id: z.number(), name_ar: z.string().nullable(), name_fr: z.string().nullable() }).nullable(),
    daira: z.object({ name_ar: z.string(), name_fr: z.string().nullable() }).nullable().optional()
  }),
  items: z.array(MerchantDashboardOrderItemSchema)
}).passthrough();

export type MerchantDashboardStore = z.infer<typeof MerchantDashboardStoreSchema>;

export type MerchantDashboard = {
  store: MerchantDashboardStore;
  productCount: number;
  orders: ReturnType<typeof groupMerchantOrderRows>["orders"];
  pendingOrderCount: number;
  quotedOrderCount: number;
};

export async function fetchMerchantDashboard(storeId: string, signal?: AbortSignal): Promise<MerchantDashboard> {
  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("not_authenticated");

  let storeRequest = client
    .from("stores")
    .select("id, name, slug, phone, commune, logo_url, is_verified, rating")
    .eq("id", storeId);
  if (signal) storeRequest = storeRequest.abortSignal(signal);
  const { data: storeData, error: storeError } = await storeRequest.maybeSingle();

  if (storeError) throw storeError;
  if (!storeData) throw new Error("merchant_store_not_found");

  let offerCountRequest = client
    .from("store_offers")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId);
  let orderItemsRequest = client
    .from("merchant_orders")
    .select("id, status, subtotal, shipping_fee, quoted_at, created_at, order:orders!inner(id, status, full_name, commune, delivery_type, created_at, country_code, currency_code, region:country_regions!orders_country_region_fkey(name_ar, name_fr, name_en), secondary_region:country_regions!orders_country_secondary_region_fkey(name_ar, name_fr, name_en), wilaya:wilayas(id, name_ar, name_fr)), items:order_items!inner(id, store_id, merchant_archived_at, product_name, quantity)")
    .eq("store_id", storeId)
    .eq("items.store_id", storeId)
    .is("items.merchant_archived_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (signal) {
    offerCountRequest = offerCountRequest.abortSignal(signal);
    orderItemsRequest = orderItemsRequest.abortSignal(signal);
  }
  const [offerCountResult, orderItemsResult] = await Promise.all([
    offerCountRequest,
    orderItemsRequest
  ]);

  if (offerCountResult.error) throw offerCountResult.error;
  if (orderItemsResult.error) throw orderItemsResult.error;

  const store = MerchantDashboardStoreSchema.parse(storeData as unknown);
  const dashboardOrders = MerchantDashboardOrderRowSchema.array().parse(orderItemsResult.data as unknown);
  const rows: MerchantOrderRow[] = dashboardOrders.flatMap((merchantOrder) =>
    merchantOrder.items.map((item) => ({
      id: item.id,
      product_name: item.product_name,
      quantity: item.quantity,
      merchant_order: {
        id: merchantOrder.id,
        status: merchantOrder.status,
        subtotal: merchantOrder.subtotal,
        shipping_fee: merchantOrder.shipping_fee,
        quoted_at: merchantOrder.quoted_at
      },
      order: merchantOrder.order
    }))
  );
  const summary = groupMerchantOrderRows(rows);

  return {
    store,
    productCount: offerCountResult.count ?? 0,
    orders: summary.orders,
    pendingOrderCount: summary.pendingCount,
    quotedOrderCount: summary.quotedCount
  };
}


const MerchantOrderDetailSchema = z.object({
  id: z.string().uuid(),
  order_id: z.string().uuid(),
  store_id: z.string().uuid(),
  status: z.string(),
  subtotal: z.coerce.number(),
  shipping_fee: z.coerce.number(),
  quoted_at: z.string().nullable(),
  payment_status: z.string(),
  paid_amount: z.coerce.number().nullable(),
  paid_at: z.string().nullable(),
  completion_status: z.enum(["pending", "disputed", "completed"]).default("pending"),
  seller_confirmed_at: z.string().nullable().optional(),
  seller_confirmed_by: z.string().uuid().nullable().optional(),
  customer_confirmed_at: z.string().nullable().optional(),
  customer_confirmed_by: z.string().uuid().nullable().optional(),
  completed_at: z.string().nullable().optional(),
  disputed_at: z.string().nullable().optional(),
  dispute_opened_by: z.string().uuid().nullable().optional(),
  dispute_reason: z.string().nullable().optional(),
  order: z.object({
    id: z.string().uuid(),
    status: z.string(),
    full_name: z.string().nullable(),
    phone: z.string().nullable(),
    commune: z.string().nullable(),
    country_code: z.string().length(2),
    currency_code: z.string().length(3),
    region_id: z.number().nullable(),
    secondary_region_id: z.number().nullable(),
    region: z.object({ name_ar: z.string(), name_fr: z.string().nullable(), name_en: z.string().nullable() }).nullable(),
    secondary_region: z.object({ name_ar: z.string(), name_fr: z.string().nullable(), name_en: z.string().nullable() }).nullable(),
    wilaya_id: z.number().nullable().optional(),
    address_line: z.string().nullable(),
    delivery_type: z.string(),
    payment_method: z.string().nullable(),
    created_at: z.string(),
    wilaya: z.object({ id: z.number(), name_ar: z.string().nullable(), name_fr: z.string().nullable() }).nullable().optional(),
    daira: z.object({ name_ar: z.string(), name_fr: z.string().nullable() }).nullable().optional()
  })
}).passthrough();

const MerchantOrderItemDetailSchema = z.object({
  id: z.string().uuid(),
  product_name: z.string().nullable(),
  quantity: z.coerce.number(),
  unit_price: z.coerce.number(),
  options: z.unknown().optional()
}).passthrough();

const MerchantShipmentSchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
  fee: z.coerce.number().nullable().optional(),
  updated_at: z.string().nullable().optional(),
  notes: z.string().nullable().optional()
}).passthrough();

const MerchantTrackingEventSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["preparing", "ready_for_dispatch", "out_for_delivery", "delivered"]),
  note: z.string().nullable(),
  created_at: z.string()
}).passthrough();

export type MerchantOrderDetail = {
  merchantOrder: z.infer<typeof MerchantOrderDetailSchema>;
  items: z.infer<typeof MerchantOrderItemDetailSchema>[];
  shipment: z.infer<typeof MerchantShipmentSchema> | null;
  trackingEvents: MerchantTrackingEvent[];
  completionData: Awaited<ReturnType<typeof fetchMerchantOrderCompletionData>>;
};

export type MerchantTrackingEvent = z.infer<typeof MerchantTrackingEventSchema>;
export type MerchantTrackingStatus = "preparing" | "ready_for_dispatch" | "out_for_delivery" | "delivered";

export async function fetchMerchantOrderDetails(
  merchantOrderId: string,
  storeId: string,
  signal?: AbortSignal
): Promise<MerchantOrderDetail> {
  const client = getSupabaseClient();
  const { data: authData, error: authError } = await client.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("not_authenticated");

  let teamMembershipRequest = client
    .from("store_team_members")
    .select("id, role")
    .eq("store_id", storeId)
    .eq("user_id", authData.user.id);
  if (signal) teamMembershipRequest = teamMembershipRequest.abortSignal(signal);
  const { data: teamMembership, error: membershipError } = await teamMembershipRequest.maybeSingle();

  if (membershipError) throw membershipError;
  if (!teamMembership) throw new Error("merchant_store_not_found");

  let merchantOrderRequest = client
    .from("merchant_orders")
    .select("id, order_id, store_id, status, subtotal, shipping_fee, quoted_at, payment_status, paid_amount, paid_at, completion_status, seller_confirmed_at, seller_confirmed_by, customer_confirmed_at, customer_confirmed_by, completed_at, disputed_at, dispute_opened_by, dispute_reason, order:orders!inner(id, status, full_name, phone, commune, country_code, currency_code, region_id, secondary_region_id, address_line, delivery_type, payment_method, created_at, region:country_regions!orders_country_region_fkey(name_ar, name_fr, name_en), secondary_region:country_regions!orders_country_secondary_region_fkey(name_ar, name_fr, name_en), wilaya:wilayas(id, name_ar, name_fr), daira:country_regions!orders_daira_region_fkey(name_ar, name_fr))")
    .eq("id", merchantOrderId)
    .eq("store_id", storeId);
  if (signal) merchantOrderRequest = merchantOrderRequest.abortSignal(signal);
  const { data: merchantOrderData, error: merchantOrderError } = await merchantOrderRequest.maybeSingle();

  if (merchantOrderError) throw merchantOrderError;
  if (!merchantOrderData) throw new Error("merchant_order_not_found");

  const merchantOrder = MerchantOrderDetailSchema.parse(merchantOrderData as unknown);
  const [itemsResult, shipmentResult, trackingEvents, completionData] = await Promise.all([
    (() => {
      let request = client
        .from("order_items")
        .select("id, product_name, quantity, unit_price, options")
        .eq("merchant_order_id", merchantOrderId)
        .eq("store_id", storeId)
        .is("merchant_archived_at", null)
        .order("id", { ascending: true });
      if (signal) request = request.abortSignal(signal);
      return request;
    })(),
    (() => {
      let request = client
        .from("shipments")
        .select("id, status, fee, updated_at, notes")
        .eq("merchant_order_id", merchantOrderId);
      if (signal) request = request.abortSignal(signal);
      return request.maybeSingle();
    })(),
    fetchMerchantOrderTracking(merchantOrderId, signal),
    fetchMerchantOrderCompletionData([merchantOrderId], signal)
  ]);

  if (itemsResult.error) throw itemsResult.error;
  if (shipmentResult.error) throw shipmentResult.error;

  return {
    merchantOrder,
    items: MerchantOrderItemDetailSchema.array().parse(itemsResult.data as unknown),
    shipment: shipmentResult.data
      ? MerchantShipmentSchema.parse(shipmentResult.data as unknown)
      : null,
    trackingEvents: [...trackingEvents].sort((first, second) => Date.parse(first.created_at) - Date.parse(second.created_at)),
    completionData
  };
}

export async function submitMerchantOrderQuote(
  merchantOrderId: string,
  shippingFee: number
): Promise<void> {
  assertActionRateLimit("merchant:quote:" + merchantOrderId, 2_000);
  if (!Number.isInteger(shippingFee) || shippingFee < 0 || shippingFee > 1_000_000) {
    throw new Error("invalid_shipping_fee");
  }

  const { error } = await getSupabaseClient().rpc("merchant_submit_order_quote", {
    _merchant_order_id: merchantOrderId,
    _shipping_fee: shippingFee
  });

  if (error) throw error;
}

export async function rejectMerchantOrder(
  merchantOrderId: string,
  reason: string | null = null
): Promise<void> {
  assertActionRateLimit("merchant:reject:" + merchantOrderId, 2_000);
  const normalizedReason = reason?.trim() ?? null;
  if (normalizedReason && normalizedReason.length > 500) {
    throw new Error("merchant_rejection_reason_too_long");
  }
  if (normalizedReason && /(https?:\/\/|www\.)/i.test(normalizedReason)) {
    throw new Error("merchant_rejection_reason_links_not_allowed");
  }

  const { error } = await getSupabaseClient().rpc("merchant_reject_order", {
    _merchant_order_id: merchantOrderId,
    _reason: normalizedReason
  });

  if (error) throw error;
}

export async function fetchMerchantOrderTracking(
  merchantOrderId: string,
  signal?: AbortSignal
): Promise<MerchantTrackingEvent[]> {
  let request = getSupabaseClient().rpc("fetch_merchant_order_tracking", {
    _merchant_order_id: merchantOrderId
  });
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;

  if (error) throw error;
  return MerchantTrackingEventSchema.array().parse(data as unknown);
}

export async function updateMerchantOrderTracking(
  merchantOrderId: string,
  status: MerchantTrackingStatus
): Promise<void> {
  assertActionRateLimit("merchant:tracking:" + merchantOrderId, 2_000);
  const { error } = await getSupabaseClient().rpc("merchant_update_order_tracking", {
    _merchant_order_id: merchantOrderId,
    _status: status,
    _note: null
  });

  if (error) throw error;
}

export async function collectMerchantOrderCod(merchantOrderId: string): Promise<void> {
  assertActionRateLimit("merchant:collect-cod:" + merchantOrderId, 2_000);
  const { error } = await getSupabaseClient().rpc("collect_merchant_order_cod", {
    _merchant_order_id: merchantOrderId
  });

  if (error) throw error;
}

