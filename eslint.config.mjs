import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";
export default ts.config(
  { ignores: [".next/", "out/", "node_modules/", ".netlify/", "test-results/", "next-env.d.ts"] },
  ...ts.configs.recommended,
  { files: ["src/**/*.{ts,tsx}"], plugins: { "react-hooks": hooks }, rules: { "react-hooks/rules-of-hooks": "error", "react-hooks/exhaustive-deps": "error" } },
);
