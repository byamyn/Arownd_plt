import { memo, useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CustomerNavigation } from "@/components/customer-navigation";
import { CustomerMainHeader } from "@/components/customer-main-header";
import { EmptyState, ErrorState } from "@/components/customer-ui";
import {
  Button,
  Caption,
  Icon,
  Image as UiImage,
  PriceDisplay,
  Text as UiText,
  ProductFeedSkeleton
} from "@/components/ui";
import { OfferLikeButton } from "@/components/offer-social";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import {
  fetchFeaturedStores,
  fetchHomeProducts,
  fetchProductDetails,
  fetchProductOffers,
  fetchStoreDetails,
  fetchStoreOffers,
  formatMarketPrice,
  getPrimaryImage,
  type FeaturedStore,
  type HomeProduct
} from "@/lib/catalog";
import { BROWSING_CURRENCY_QUERY_KEY, fetchBrowsingCurrencyCode } from "@/lib/country-service";
import { fetchApprovedReviews } from "@/lib/reviews";
import { fetchMerchantAccess } from "@/lib/merchant";
import { translate, useLanguage } from "@/lib/i18n";
import { registerHomeReselectHandler } from "@/lib/customer-navigation-state";
import { designTokens, useAppTheme } from "@/lib/theme";

const ProductFeedCard = memo(function ProductFeedCard({ item, price }: {
  item: HomeProduct;
  price: string;
}) {
  const theme = useAppTheme();
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const imageUrl = getPrimaryImage(item);

  const openProduct = () => {
    void queryClient.prefetchQuery({
      queryKey: ["customer-product", item.product.id],
      queryFn: ({ signal }) => fetchProductDetails(item.product.id, signal),
      staleTime: 60_000
    });
    void queryClient.prefetchQuery({
      queryKey: ["customer-product-offers", item.product.id],
      queryFn: ({ signal }) => fetchProductOffers(item.product.id, signal),
      staleTime: 30_000
    });
    void queryClient.prefetchQuery({
      queryKey: ["approved-reviews", "product", item.product.id],
      queryFn: ({ signal }) => fetchApprovedReviews("product", item.product.id, signal),
      staleTime: 60_000
    });
    router.push({ pathname: "/product/[productId]", params: { productId: item.product.id, offerId: item.id } });
  };

  const openStore = () => {
    void queryClient.prefetchQuery({
      queryKey: ["customer-store", item.store.id],
      queryFn: ({ signal }) => fetchStoreDetails(item.store.id, signal),
      staleTime: 60_000
    });
    void queryClient.prefetchQuery({
      queryKey: ["customer-store-offers", item.store.id],
      queryFn: ({ signal }) => fetchStoreOffers(item.store.id, signal),
      staleTime: 30_000
    });
    router.push({ pathname: "/store/[storeId]", params: { storeId: item.store.id } });
  };

  return (
    <View style={[styles.postCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Pressable
        onPress={openStore}
        accessibilityRole="button"
        accessibilityLabel={item.store.name}
        style={styles.postAuthor}
      >
        <View style={[styles.authorAvatar, { backgroundColor: theme.colors.surfaceMuted }]}>
          {item.store.logo_url ? (
            <UiImage
              uri={item.store.logo_url}
              accessibilityLabel={item.store.name}
              aspectRatio={1}
              style={styles.authorAvatarImage}
            />
          ) : (
            <Icon name="store" size={19} color={theme.colors.muted} accessibilityHidden />
          )}
        </View>
        <View style={styles.authorCopy}>
          <UiText weight="700" numberOfLines={1}>{item.store.name}</UiText>
        </View>
        <Icon name="chevron-left" size={18} color={theme.colors.muted} accessibilityHidden />
      </Pressable>

      <Pressable
        onPress={openProduct}
        accessibilityRole="button"
        accessibilityLabel={item.product.name}
        style={styles.postMedia}
      >
        {imageUrl ? (
          <UiImage
            uri={imageUrl}
            accessibilityLabel={item.product.name}
            aspectRatio={1.12}
            style={styles.postImage}
          />
        ) : (
          <View style={[styles.imageFallback, { backgroundColor: theme.colors.surfaceMuted }]}>
            <Icon name="image" size={38} color={theme.colors.subtle} accessibilityHidden />
          </View>
        )}
      </Pressable>

      <View style={styles.postDetails}>
        <View style={styles.postTitleRow}>
          <UiText weight="700" numberOfLines={2} style={styles.productName}>{item.product.name}</UiText>
        </View>
        {item.product.description ? (
          <Caption numberOfLines={2}>{item.product.description}</Caption>
        ) : null}
        <View style={styles.postFooter}>
          <PriceDisplay value={price} />
          <Button label={translate("homeBuyNow")} onPress={openProduct} size="sm" style={styles.buyButton} />
        </View>
        <View style={styles.socialActions}>
          <OfferLikeButton offerId={item.id} compact />
          <Button
            label={language === "ar" ? "التعليقات" : "Comments"}
            onPress={openProduct}
            size="sm"
            variant="outline"
            startIcon={<Icon name="message-circle" size={16} />}
          />
        </View>
      </View>
    </View>
  );
});

const FeaturedStoreBubble = memo(function FeaturedStoreBubble({ store }: { store: FeaturedStore }) {
  const theme = useAppTheme();
  const queryClient = useQueryClient();

  const openStore = () => {
    void queryClient.prefetchQuery({
      queryKey: ["customer-store", store.id],
      queryFn: ({ signal }) => fetchStoreDetails(store.id, signal),
      staleTime: 60_000
    });
    void queryClient.prefetchQuery({
      queryKey: ["customer-store-offers", store.id],
      queryFn: ({ signal }) => fetchStoreOffers(store.id, signal),
      staleTime: 30_000
    });
    router.push({ pathname: "/store/[storeId]", params: { storeId: store.id } });
  };

  return (
    <Pressable
      onPress={openStore}
      accessibilityRole="button"
      accessibilityLabel={store.name}
      style={styles.featuredStore}
    >
      <View style={[styles.featuredAvatarRing, { borderColor: theme.colors.accent }]}>
        <View style={[styles.featuredAvatar, { backgroundColor: theme.colors.surfaceMuted }]}>
          {store.logo_url ? (
            <UiImage
              uri={store.logo_url}
              accessibilityLabel={store.name}
              aspectRatio={1}
              style={styles.featuredAvatarImage}
            />
          ) : (
            <Icon name="store" size={22} color={theme.colors.muted} accessibilityHidden />
          )}
        </View>
      </View>
      <UiText numberOfLines={1} weight="600" style={styles.featuredStoreName}>{store.name}</UiText>
    </Pressable>
  );
});

export default function CustomerHomeScreen() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const theme = useAppTheme();
  const feedListRef = useRef<FlatList<HomeProduct>>(null);

  const browsingCurrency = useQuery({
    queryKey: BROWSING_CURRENCY_QUERY_KEY,
    queryFn: ({ signal }) => fetchBrowsingCurrencyCode(signal),
    staleTime: 60_000
  });
  const products = useQuery({
    queryKey: ["customer-home-products"],
    queryFn: ({ signal }) => fetchHomeProducts(signal),
    staleTime: 60_000
  });
  const featuredStores = useQuery({
    queryKey: ["customer-featured-stores"],
    queryFn: ({ signal }) => fetchFeaturedStores(signal),
    staleTime: 120_000
  });

  const merchantAccess = useQuery({
    queryKey: ["merchant-access"],
    queryFn: ({ signal }) => fetchMerchantAccess(signal),
    staleTime: 30_000,
    retry: false
  });
  const canPublishProducts = merchantAccess.data?.status === "merchant_ready" &&
    (merchantAccess.data.teamRole === "owner" || merchantAccess.data.teamRole === "admin");

  useEffect(() => registerHomeReselectHandler(() => {
    feedListRef.current?.scrollToOffset({ offset: 0, animated: true });
    void queryClient.invalidateQueries({ queryKey: ["customer-home-products"], exact: true });
    void queryClient.invalidateQueries({ queryKey: ["customer-featured-stores"], exact: true });
    void queryClient.invalidateQueries({ queryKey: BROWSING_CURRENCY_QUERY_KEY, exact: true });
  }), [queryClient]);

  const handleRefresh = useCallback(() => {
    void Promise.all([products.refetch(), featuredStores.refetch(), browsingCurrency.refetch()]);
  }, [products, featuredStores, browsingCurrency]);

  const renderProduct = useCallback(({ item }: { item: HomeProduct }) => (
    <ProductFeedCard
      item={item}
      price={browsingCurrency.data ? formatMarketPrice(item.price, browsingCurrency.data) : "—"}
    />
  ), [browsingCurrency.data]);

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.intro}>
        <View style={styles.introCopy}>
          <UiText weight="800" style={styles.pageTitle}>
            {language === "ar" ? "موجز Arownd" : "Arownd Feed"}
          </UiText>
          <Caption>
            {language === "ar"
              ? "اكتشف المتاجر والمنتجات الجديدة من حولك."
              : "Discover stores and products from your community."}
          </Caption>
        </View>
        <Pressable
          onPress={() => router.push("/explore")}
          accessibilityRole="button"
          accessibilityLabel={translate("navExplore")}
          style={[styles.searchButton, { backgroundColor: theme.colors.surfaceSecondary }]}
        >
          <Icon name="search" size={20} color={theme.colors.foreground} accessibilityHidden />
        </Pressable>
      </View>

      {canPublishProducts ? (
        <Pressable
          onPress={() => router.push("/merchant/products/new")}
          accessibilityRole="button"
          accessibilityLabel={language === "ar" ? "نشر منتج جديد" : "Publish a product"}
          style={[styles.publishProductButton, { backgroundColor: theme.colors.accent }]}
        >
          <Icon name="plus" size={18} color={theme.colors.accentForeground} accessibilityHidden />
          <UiText weight="700" style={{ color: theme.colors.accentForeground }}>
            {language === "ar" ? "نشر منتج" : "Publish a product"}
          </UiText>
        </Pressable>
      ) : null}

      <View style={styles.sectionHeading}>
        <UiText weight="700">
          {language === "ar" ? "متاجر تستحق الاكتشاف" : "Stores to discover"}
        </UiText>
        <Pressable onPress={() => router.push("/explore")} accessibilityRole="button">
          <Caption tone="accentMuted">
            {language === "ar" ? "استكشف الكل" : "Explore all"}
          </Caption>
        </Pressable>
      </View>

      {featuredStores.isError ? (
        <View style={[styles.storeStripFallback, { backgroundColor: theme.colors.surfaceSecondary }]}>
          <Caption>{language === "ar" ? "تعذر تحميل المتاجر المميزة." : "Featured stores could not be loaded."}</Caption>
          <Pressable onPress={() => void featuredStores.refetch()} accessibilityRole="button">
            <Caption tone="accentMuted">{translate("retry")}</Caption>
          </Pressable>
        </View>
      ) : (
        <FlatList
          horizontal
          inverted={language === "ar"}
          data={featuredStores.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FeaturedStoreBubble store={item} />}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.featuredStoresList}
          ListEmptyComponent={featuredStores.isPending ? (
            <View style={styles.storeStripFallback}>
              <Caption>{translate("stateLoading")}</Caption>
            </View>
          ) : (
            <View style={styles.storeStripFallback}>
              <Caption>{language === "ar" ? "ستظهر المتاجر المميزة هنا." : "Featured stores will appear here."}</Caption>
            </View>
          )}
        />
      )}

      <View style={styles.sectionHeading}>
        <UiText weight="700">
          {language === "ar" ? "منشورات المنتجات" : "Product posts"}
        </UiText>
        <Caption>{products.data?.length ?? 0}</Caption>
      </View>
    </View>
  );

  const emptyContent = products.isPending ? (
    <ProductFeedSkeleton />
  ) : products.isError ? (
    <View style={styles.feedState}>
      <ErrorState
        title={translate("catalogLoadError")}
        retryLabel={translate("retry")}
        busy={products.isFetching}
        onRetry={() => void products.refetch()}
      />
    </View>
  ) : (
    <View style={styles.feedState}>
      <EmptyState
        icon="package"
        title={translate("homeNoProducts")}
        hint={translate("homeNoProductsHint")}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <View style={styles.screenHeader}>
        <CustomerMainHeader />
      </View>
      <View style={styles.feedViewport}>
        <PullToRefresh
          refreshing={products.isFetching || featuredStores.isFetching || browsingCurrency.isFetching}
          onRefresh={handleRefresh}
          renderContent={(onScroll) => (
            <FlatList
              ref={feedListRef}
              data={products.data ?? []}
              renderItem={renderProduct}
              keyExtractor={(item) => item.id}
              ListHeaderComponent={listHeader}
              ListEmptyComponent={emptyContent}
              showsVerticalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              initialNumToRender={3}
              maxToRenderPerBatch={4}
              windowSize={5}
              removeClippedSubviews
              contentContainerStyle={styles.feedListContent}
            />
          )}
        />
      </View>
      <CustomerNavigation />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screenHeader: {
    paddingHorizontal: designTokens.spacing.xl,
    paddingTop: designTokens.spacing.sm,
    paddingBottom: designTokens.spacing.xs
  },
  feedViewport: { flex: 1 },
  feedListContent: {
    flexGrow: 1,
    paddingHorizontal: designTokens.spacing.md,
    paddingBottom: designTokens.spacing.xl,
    gap: designTokens.spacing.md
  },
  listHeader: { gap: designTokens.spacing.md, paddingBottom: designTokens.spacing.xs },
  intro: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: designTokens.spacing.md },
  introCopy: { flex: 1, gap: 4 },
  pageTitle: { fontSize: 23, lineHeight: 30 },
  searchButton: {
    width: 42,
    height: 42,
    borderRadius: designTokens.radius.pill,
    alignItems: "center",
    justifyContent: "center"
  },
  publishProductButton: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: designTokens.spacing.xs,
    paddingHorizontal: designTokens.spacing.lg,
    borderRadius: designTokens.radius.pill
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: designTokens.spacing.sm
  },
  featuredStoresList: { gap: designTokens.spacing.md, paddingVertical: 2 },
  featuredStore: { width: 76, alignItems: "center", gap: designTokens.spacing.xs },
  featuredAvatarRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    padding: 3
  },
  featuredAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  featuredAvatarImage: { width: 56, height: 56, borderRadius: 28 },
  featuredStoreName: { fontSize: 11, textAlign: "center", maxWidth: 76 },
  storeStripFallback: {
    minHeight: 74,
    justifyContent: "center",
    alignItems: "center",
    gap: designTokens.spacing.xs,
    paddingHorizontal: designTokens.spacing.md,
    borderRadius: designTokens.radius.lg
  },
  feedState: {
    flex: 1,
    justifyContent: "center",
    padding: designTokens.spacing.lg
  },
  postCard: {
    borderWidth: 1,
    borderRadius: designTokens.radius.lg,
    overflow: "hidden"
  },
  postAuthor: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: designTokens.spacing.sm,
    paddingHorizontal: designTokens.spacing.md
  },
  authorAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  authorAvatarImage: { width: 42, height: 42, borderRadius: 21 },
  authorCopy: { flex: 1, gap: 2 },
  postMedia: { width: "100%" },
  postImage: { width: "100%", borderRadius: 0 },
  imageFallback: {
    width: "100%",
    aspectRatio: 1.12,
    alignItems: "center",
    justifyContent: "center"
  },
  postDetails: { padding: designTokens.spacing.md, gap: designTokens.spacing.sm },
  postTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: designTokens.spacing.sm },
  productName: { flex: 1, fontSize: 16, lineHeight: 22 },
  postFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: designTokens.spacing.sm },
  socialActions: { flexDirection: "row", alignItems: "center", gap: designTokens.spacing.md },
  buyButton: { minHeight: 42, minWidth: 112, borderRadius: designTokens.radius.lg }
});
