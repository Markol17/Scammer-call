import http from 'http';
import WebSocket, { WebSocketServer } from 'ws';
import { handleTwilioConnection } from './twilioHandler';
import { handleWebAppConnection } from './webAppHandler';

// Active WebSocket connections tracking
const webAppConnections = new Set<WebSocket>();

/**
 * Set up WebSocket servers and upgrade handling
 */
export function setupWebSocket(server: http.Server): WebSocketServer {
	// Unified WebSocket server for both web app and Twilio connections
	const wss = new WebSocketServer({
		noServer: true,
		clientTracking: true,
	});

	// Unified WebSocket connection handler
	wss.on('connection', (ws: WebSocket, request) => {
		const pathname = new URL(request.url!, `http://${request.headers.host}`).pathname;

		if (pathname === '/ws') {
			// Web app connection
			handleWebAppConnection(ws, webAppConnections);
		} else if (pathname === '/media-stream') {
			// Twilio Media Stream connection
			handleTwilioConnection(ws, webAppConnections);
		}
	});

	// Unified WebSocket upgrade handling
	server.on('upgrade', (request, socket, head) => {
		const pathname = new URL(request.url!, `http://${request.headers.host}`).pathname;

		if (pathname === '/ws' || pathname === '/media-stream') {
			// Handle all WebSocket connections through unified server
			wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
				wss.emit('connection', ws, request);
			});
		}
	});

	return wss;
}

/**
 * Get web app connections for broadcasting
 */
export function getWebAppConnections(): Set<WebSocket> {
	return webAppConnections;
}
