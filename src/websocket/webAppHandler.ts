import WebSocket from 'ws';
import { handleAudioStream, handleOutgoingAudio } from '../controllers/audioController';
import { sendWebSocketMessage } from '../utils/websocket';

/**
 * Handle web app WebSocket connections
 */
export function handleWebAppConnection(ws: WebSocket, webAppConnections: Set<WebSocket>): void {
	console.log('🚀 Web app WebSocket connected');
	webAppConnections.add(ws);

	ws.on('message', async (message: Buffer) => {
		try {
			const { type, data } = JSON.parse(message.toString());

			switch (type) {
				case 'audio-stream':
					await handleAudioStream(data, webAppConnections);
					break;
				case 'outgoing-audio':
					await handleOutgoingAudio(data);
					break;
				default:
					console.warn('Unknown message type:', type);
			}
		} catch (error) {
			console.error('❌ WebSocket message processing error:', error);
			sendWebSocketMessage(ws, 'error', { message: 'Message processing failed' });
		}
	});

	ws.on('close', () => {
		console.log('📤 Web app WebSocket disconnected');
		webAppConnections.delete(ws);
	});

	ws.on('error', (error: Error) => {
		console.error('❌ Web app WebSocket error:', error);
		webAppConnections.delete(ws);
	});
}
