import { Redirect } from "expo-router";

/**
 * Compatibility route for older business-signup links.
 * New users create one Arownd account, then may open a store from that account.
 */
export default function BusinessSignupScreen() {
  return <Redirect href="/signup-personal" />;
}
