// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // Deno code (Edge Functions) is checked with `deno check`, not the app config
    ignores: ["dist/*", "node_modules/*", ".expo/*", "supabase/.temp/*", "supabase/functions/api/index.ts", "supabase/functions/api/ai.ts"],
  },
]);
