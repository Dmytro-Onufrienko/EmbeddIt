// Shared by the packages; client and server have their own.
import tseslint from "typescript-eslint";

export default tseslint.config(...tseslint.configs.recommended, { rules: { "func-style": ["error", "expression"], "prefer-arrow-callback": "error" } });
