// Shared by the packages and apps/mcp; web and api have their own.
import tseslint from "typescript-eslint";

export default tseslint.config(...tseslint.configs.recommended);
