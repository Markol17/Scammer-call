/// <reference types="vite/client" />

interface ImportMetaEnv {
	// Add custom environment variables here if needed
	// readonly VITE_CUSTOM_VAR: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
