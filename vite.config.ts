import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [react()],
	root: 'frontend',
	build: {
		outDir: '../dist/public',
		emptyOutDir: true,
	},
	server: {
		port: 5173,
		proxy: {
			// API endpoints
			'^/(make-call|voices|test-voice|usage|health)': {
				target: 'http://localhost:3000',
				changeOrigin: true,
			},
			// Raw WebSocket endpoint for web app
			'/ws': {
				target: 'ws://localhost:3000',
				ws: true,
			},
		},
	},
});
