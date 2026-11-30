import { Redirect } from "expo-router";
import { needsOnboarding } from "@/src/features/onboarding/state";

export default function Index() {
  // First launch: the 3-step setup; afterwards straight into Today
  return <Redirect href={needsOnboarding() ? "/onboarding" : "/(tabs)/dashboard"} />;
}
