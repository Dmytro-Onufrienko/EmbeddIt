import tseslint from "typescript-eslint";

export default tseslint.config({ ignores: ["dist/**"] }, ...tseslint.configs.recommended, { rules: { "func-style": ["error", "expression"], "prefer-arrow-callback": "error" } });
