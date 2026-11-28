import { Pressable, StyleSheet, View } from "react-native";

import { Icon, Text as UiText } from "@/components/ui";
import { brandColors } from "@/lib/design-system/colors";
import { designTokens, useAppTheme } from "@/lib/theme";
import { translate, useLanguage } from "@/lib/i18n";

const STRIPE_COUNT = 8;

type StudioBannerProps = {
  onPress: () => void;
};

function StoreAwning() {
  return (
    <View style={styles.awning} accessible={false}>
      {Array.from({ length: STRIPE_COUNT }, (_, index) => {
        const color = index % 2 === 0 ? brandColors.primary : brandColors.white;
        return (
          <View key={index} style={styles.stripe}>
            <View style={[styles.stripeTop, { backgroundColor: color }]} />
            <View style={styles.scallop}>
              <View style={[styles.scallopCircle, { backgroundColor: color }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function StudioBanner({ onPress }: StudioBannerProps) {
  const theme = useAppTheme();
  const { language } = useLanguage();

  return (
    <View style={[styles.card, { backgroundColor: brandColors.black, borderColor: theme.colors.divider }]}>
      <StoreAwning />
      <View style={styles.body}>
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Icon name="store" size={26} color={brandColors.white} />
          </View>
          <View style={styles.headerText}>
            <UiText style={styles.title}>{translate("studioBannerTitle", language)}</UiText>
            <UiText style={styles.subtitle}>{translate("merchantMyStore", language)}</UiText>
          </View>
        </View>

        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={translate("studioBannerAction", language)}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
        >
          <UiText style={styles.ctaLabel}>{translate("studioBannerAction", language)}</UiText>
          <Icon
            name={language === "ar" ? "arrow-left" : "arrow-right"}
            size={18}
            color={brandColors.white}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    overflow: "hidden",
    marginVertical: designTokens.spacing.sm,
    borderWidth: StyleSheet.hairlineWidth
  },
  awning: {
    flexDirection: "row"
  },
  stripe: {
    flex: 1
  },
  stripeTop: {
    height: 14
  },
  scallop: {
    width: "100%",
    aspectRatio: 2,
    overflow: "hidden"
  },
  scallopCircle: {
    position: "absolute",
    top: "-100%",
    left: 0,
    width: "100%",
    aspectRatio: 1,
    borderRadius: 999
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 16
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: brandColors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  headerText: {
    flex: 1,
    minWidth: 0
  },
  title: {
    color: brandColors.white,
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 28,
    textAlign: "auto"
  },
  subtitle: {
    color: brandColors.midGray,
    fontSize: 13,
    marginTop: 2
  },
  cta: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
    backgroundColor: brandColors.primary,
    paddingHorizontal: designTokens.spacing.md
  },
  ctaPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }]
  },
  ctaLabel: {
    color: brandColors.white,
    fontSize: 16,
    fontWeight: "600"
  }
});
