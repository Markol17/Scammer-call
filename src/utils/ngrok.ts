import config from '../config';

// Global variable to store current ngrok URL
let currentNgrokUrl = config.server.ngrokUrl;

/**
 * Get ngrok URL automatically by querying the ngrok API
 */
export async function getNgrokUrl(): Promise<string> {
	try {
		const response = await fetch('http://localhost:4040/api/tunnels');
		const data = await response.json();
		const httpsUrl = data.tunnels?.find(
			(tunnel: any) => tunnel.public_url?.startsWith('https://') && tunnel.config?.addr?.includes('3000')
		)?.public_url;
		const url = httpsUrl || config.server.ngrokUrl;
		currentNgrokUrl = url; // Update global variable
		return url;
	} catch (error) {
		console.warn('⚠️ Could not fetch ngrok URL, using config default');
		return config.server.ngrokUrl;
	}
}

/**
 * Get the current ngrok URL
 */
export function getCurrentNgrokUrl(): string {
	return currentNgrokUrl;
}

/**
 * Set the current ngrok URL
 */
export function setCurrentNgrokUrl(url: string): void {
	currentNgrokUrl = url;
}
