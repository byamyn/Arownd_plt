import { useQuery } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppHeader, Icon, IconButton, Text as UiText } from "@/components/ui";
import { useMerchantStudioDrawer } from "@/components/merchant-studio-drawer";
import { fetchMerchantAccess } from "@/lib/merchant";
import { translate, useLanguage } from "@/lib/i18n";
import { designTokens, useAppTheme } from "@/lib/theme";

export default function MerchantAccountSettingsScreen() {
  useLanguage();
  const theme = useAppTheme();
  const openDrawer = useMerchantStudioDrawer();
  const access = useQuery({
    queryKey: ["merchant-access"],
    queryFn: ({ signal }) => fetchMerchantAccess(signal),
    retry: false
  });

  if (access.isPending) {
    return <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}><View style={styles.center}><UiText>{translate("merchantLoading")}</UiText></View></SafeAreaView>;
  }
  if (access.isError) {
    return <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]}><View style={styles.center}><UiText>{translate("merchantLoadError")}</UiText></View></SafeAreaView>;
  }
  if (!access.data) return <Redirect href="/login" />;
  if (access.data.status !== "merchant_ready" || !access.data.store?.id) return <Redirect href="/merchant" />;

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safe, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={translate("merchantAccountSettingsTitle")}
        trailing={<IconButton accessibilityLabel={translate("merchantAccountSettingsTitle")} onPress={openDrawer} variant="ghost" icon={<Icon name="menu" size={22} color={theme.colors.foreground} />} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: designTokens.spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: designTokens.spacing.xl }
});
