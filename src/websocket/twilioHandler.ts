import WebSocket from 'ws';
import { activeCalls, getElevenLabsStreaming } from '../controllers/audioController';
import { broadcastToConnections } from '../utils/websocket';

/**
 * Handle Twilio Media Stream WebSocket connections
 */
export function handleTwilioConnection(ws: WebSocket, webAppConnections: Set<WebSocket>): void {
	console.log('🎵 Twilio Media Stream WebSocket connected');
	let streamSid: string | null = null;
	let streamingTransform: any = null;
	const elevenLabsStreaming = getElevenLabsStreaming();

	ws.on('message', async (message: Buffer) => {
		try {
			const data = JSON.parse(message.toString());
			console.log('📡 Twilio Media Stream event:', data.event);

			if (data.event === 'start') {
				console.log('🎙️ Media stream started:', data.start);
				streamSid = data.start.streamSid;

				// Create ElevenLabs streaming transformation
				try {
					streamingTransform = await elevenLabsStreaming.createStreamingTransformation();

					// Set up audio callback to send transformed audio back to Twilio
					streamingTransform.onAudio((audioBase64: string) => {
						if (streamSid) {
							const response = {
								event: 'media',
								streamSid: streamSid,
								media: {
									payload: audioBase64,
								},
							};
							ws.send(JSON.stringify(response));
							console.log('🎵 Sent transformed audio back to Twilio');
						}
					});

					// Store the call session
					if (streamSid) {
						activeCalls.set(streamSid, {
							streamSid,
							streamingTransform,
						});
					}

					// Notify web app via WebSocket
					broadcastToConnections(webAppConnections, 'call-connected', {
						streamSid: streamSid,
						callDetails: data.start,
					});

					console.log('✅ ElevenLabs streaming ready');
				} catch (error) {
					console.error('❌ Failed to create ElevenLabs streaming transformation:', error);
				}
			} else if (data.event === 'media') {
				// Forward incoming audio to web app via WebSocket
				const audioBase64 = data.media.payload;

				broadcastToConnections(webAppConnections, 'incoming-call-audio', {
					streamSid: streamSid,
					audioBase64: audioBase64,
				});

				console.log('🔊 Forwarded incoming audio to web app');
			} else if (data.event === 'stop') {
				console.log('🛑 Media stream stopped');
				if (streamingTransform) {
					streamingTransform.close();
					streamingTransform = null;
				}
				if (streamSid) {
					activeCalls.delete(streamSid);
					broadcastToConnections(webAppConnections, 'call-ended', { streamSid });
				}
			}
		} catch (error) {
			console.error('❌ Twilio message processing error:', error);
		}
	});

	ws.on('close', () => {
		console.log('📴 Twilio Media Stream disconnected');
		if (streamingTransform) {
			streamingTransform.close();
			streamingTransform = null;
		}
		if (streamSid) {
			activeCalls.delete(streamSid);
			broadcastToConnections(webAppConnections, 'call-ended', { streamSid });
		}
	});

	ws.on('error', (error: Error) => {
		console.error('❌ Twilio WebSocket error:', error);
		if (streamingTransform) {
			streamingTransform.close();
			streamingTransform = null;
		}
		if (streamSid) {
			activeCalls.delete(streamSid);
			broadcastToConnections(webAppConnections, 'call-ended', { streamSid, error: error.message });
		}
	});
}
