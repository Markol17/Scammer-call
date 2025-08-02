import WebSocket from 'ws';

/**
 * Send a structured message over WebSocket
 */
export function sendWebSocketMessage(ws: WebSocket, type: string, data: any): void {
	if (ws.readyState === WebSocket.OPEN) {
		ws.send(JSON.stringify({ type, data }));
	}
}

/**
 * Broadcast message to multiple WebSocket connections
 */
export function broadcastToConnections(connections: Set<WebSocket>, type: string, data: any): void {
	connections.forEach((ws) => {
		sendWebSocketMessage(ws, type, data);
	});
}
