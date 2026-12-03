import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  { ignores: ["**/dist", "**/coverage", "**/node_modules"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-console": "error",
    },
  },
  {
    files: ["server/**/*.ts", "shared/**/*.ts", "*.js"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["client/public/**/*.js"],
    languageOptions: { globals: globals.browser, sourceType: "script" },
  },
  {
    files: ["client/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message:
            "dangerouslySetInnerHTML is banned (XSS). Render text, or sanitise via the DOMPurify helper.",
        },
        {
          selector: "MemberExpression[object.name=/^(localStorage|sessionStorage)$/]",
          message: "Web storage is banned for auth data. Tokens live in HttpOnly cookies only.",
        },
      ],
    },
  },
  { files: ["client/**/*.tsx"], ...jsxA11y.flatConfigs.strict },
  {
    // Tests may reset web storage between cases.
    files: ["client/src/test/**", "client/**/*.test.{ts,tsx}"],
    rules: { "no-restricted-syntax": "off" },
  },
  prettier,
);
