const nextConfig = require("eslint-config-next/core-web-vitals");

module.exports = [
  ...nextConfig,
  {
    // The ArticleEdit subsystem predates the React Compiler lint rules shipped with
    // eslint-config-next 16. These rules flag intentional patterns here:
    //  - controlled debounced inputs sync external (Redux) state into local state via effects
    //  - the Slate editor mutates `editor.children` per Slate's documented API
    //  - refs are read inside debounced callbacks
    // Scoping them to warnings (off) keeps the rest of the ruleset fully enforced.
    files: ["src/components/ui/ArticleEdit/**/*.{ts,tsx}"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/use-memo": "off",
    },
  },
];