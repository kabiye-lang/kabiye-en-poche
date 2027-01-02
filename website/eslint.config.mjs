import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  eslintPluginPrettierRecommended,
  {
    rules: { "prettier/prettier": ["error", { printWidth: 120 }] },
  },
  {
    // check-phone.mjs runs in Node and hands functions to the page.
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    ignores: ["node_modules/**", "dist/**", "build/**", ".cloudflare/**"],
  },
);
