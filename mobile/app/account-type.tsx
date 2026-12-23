import { Redirect } from "expo-router";

/**
 * Compatibility route for older links.
 * Every person creates one Arownd account; business capabilities are added
 * later from the same signed-in account.
 */
export default function AccountTypeScreen() {
  return <Redirect href="/signup-personal" />;
}
