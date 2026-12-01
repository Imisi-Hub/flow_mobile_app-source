/**
 * analytics.ts -- product analytics with PostHog (funnels and retention:
 * onboarding drop-off, capture, focus completion, rituals).
 *
 * Trust by design:
 *   - off entirely until EXPO_PUBLIC_POSTHOG_KEY is set (EAS env var)
 *   - Settings → Privacy can switch it off on this device
 *   - events carry counts, flags and sources -- never task titles, notes,
 *     emails or calendar details; signed-in people are identified by their
 *     anonymous account id only
 *   - no session replay, no autocapture of text
 */
import PostHog from "posthog-react-native";
import { getKv, setKv } from "./sqlite";

const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";
const PREF = "pref.analytics";

type Props = Record<string, string | number | boolean | null>;

let client: PostHog | null = null;

function get(): PostHog | null {
  if (!KEY || getKv(PREF) === "0") return null;
  client ??= new PostHog(KEY, {
    host: HOST,
    captureAppLifecycleEvents: true,
    enableSessionReplay: false,
  });
  return client;
}

export const analytics = {
  available: !!KEY,
  enabled: () => !!KEY && getKv(PREF) !== "0",
  setEnabled(on: boolean) {
    setKv(PREF, on ? "1" : "0");
    if (!client) return;
    if (on) client.optIn().catch(() => {});
    else client.optOut().catch(() => {});
  },
  track(event: string, props?: Props) {
    get()?.capture(event, props);
  },
  screen(name: string) {
    get()?.screen(name);
  },
  identify(userId: string) {
    get()?.identify(userId);
  },
  reset() {
    get()?.reset();
  },
};

/** "/project/3f2a…" -> "/project/[id]" so screen names never carry ids. */
export function screenName(pathname: string): string {
  return pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, "[id]") || "/";
}
