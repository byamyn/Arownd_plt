import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import {
  ActionButton,
  AuthField,
  AuthLayout,
  FormError,
  InlineLink,
  SuccessPanel
} from "@/components/auth-ui";
import { requestPasswordRecovery } from "@/lib/auth-service";
import { recoverySchema, type RecoveryInput } from "@/lib/auth-validation";
import { translate, useLanguage } from "@/lib/i18n";
import { designTokens } from "@/lib/theme";

export default function ForgotPasswordScreen() {
  useLanguage();
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RecoveryInput>({
    resolver: zodResolver(recoverySchema),
    defaultValues: { email: "" }
  });

  const submit = handleSubmit(async (values) => {
    setServerError(null);

    try {
      await requestPasswordRecovery(values);
      setSent(true);
    } catch (error) {
      // Keep the response generic to prevent account enumeration, but do not
      // report success when the recovery request itself failed.
      setServerError(translate("configError"));
    }
  });

  return (
    <AuthLayout
      title={translate("forgotTitle")}
      subtitle={translate("forgotSubtitle")}
      showBack
    >
      {sent ? (
        <View style={styles.successContent}>
          <SuccessPanel
            title={translate("forgotTitle")}
            message={translate("recoverySuccess")}
          />
          <ActionButton
            label={translate("backToLogin")}
            onPress={() => router.replace("/login")}
          />
        </View>
      ) : (
        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <AuthField
                label={translate("email")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                keyboardType="email-address"
                autoComplete="email"
                icon="mail"
                placeholder={translate("emailPlaceholder")}
                error={
                  errors.email
                    ? translate(errors.email.message as "required" | "invalidEmail")
                    : undefined
                }
              />
            )}
          />

          {serverError ? <FormError message={serverError} /> : null}

          <ActionButton
            label={isSubmitting ? translate("recoveryBusy") : translate("sendRecovery")}
            onPress={() => void submit()}
            loading={isSubmitting}
          />

          <InlineLink
            label={translate("backToLogin")}
            onPress={() => router.replace("/login")}
          />
        </View>
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: designTokens.spacing.lg
  },
  successContent: {
    gap: designTokens.spacing.xl
  }
});
