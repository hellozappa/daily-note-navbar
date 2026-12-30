import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
	{ ignores: ["main.js"] },
	{
		files: ["src/**/*.ts"],
		extends: [js.configs.recommended, tseslint.configs.recommended],
		rules: {
			"@typescript-eslint/no-unused-vars": ["error", { args: "none" }],
			"@typescript-eslint/no-empty-function": "off",
		},
	},
]);
