import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import twilio from 'twilio';
import WebSocket, { WebSocketServer } from 'ws';
import config from './config';
import { ElevenLabsStreamingService } from './services/elevenlabs-streaming';
import { EnhancedVoiceTransformService } from './services/voice-service';
import {
	AudioStreamData,
	CallRequest,
	CallResponse,
	TransformedAudioData,
	VoiceSettings,
	VoiceTestRequest,
	VoicesResponse,
} from './types';

// Global variable to store current ngrok URL
let currentNgrokUrl = config.server.ngrokUrl;

// Function to get ngrok URL automatically
async function getNgrokUrl(): Promise<string> {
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

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
	cors: {
		origin: '*',
		methods: ['GET', 'POST'],
	},
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve React app in production, Vite dev server in development
if (process.env.NODE_ENV === 'production') {
	app.use(express.static(path.join(__dirname, 'public')));
} else {
	// In development, the React app runs on Vite dev server (port 5173)
	console.log('Development mode: React app served by Vite on http://localhost:5173');
}

// Twilio client
const twilioClient = twilio(config.twilio.accountSid, config.twilio.authToken);

// Enhanced voice transformation service
const voiceService = new EnhancedVoiceTransformService(config);
const elevenLabsStreaming = new ElevenLabsStreamingService(config);

// Routes
app.get('/', (req: Request, res: Response) => {
	if (process.env.NODE_ENV === 'production') {
		res.sendFile(path.join(__dirname, 'public', 'index.html'));
	} else {
		// In development, redirect to Vite dev server
		res.redirect('http://localhost:5173');
	}
});

// Initiate a call
app.post('/make-call', async (req: Request<{}, CallResponse, CallRequest>, res: Response<CallResponse>) => {
	try {
		const { toNumber, fromNumber } = req.body;

		console.log(`Making call from ${fromNumber || config.twilio.phoneNumber} to ${toNumber}`);

		const call = await twilioClient.calls.create({
			url: `${currentNgrokUrl}/voice-response`,
			to: toNumber,
			from: fromNumber || config.twilio.phoneNumber,
		});

		res.json({
			success: true,
			callSid: call.sid,
			status: call.status,
		});
	} catch (error) {
		console.error('Error making call:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
});

// Twilio voice response endpoint
app.post('/voice-response', (req: Request, res: Response) => {
	console.log('📞 Twilio voice response called');
	console.log('📡 Request headers:', req.headers);

	const response = new twilio.twiml.VoiceResponse();

	// Start a stream for real-time audio processing
	const start = response.start();
	start.stream({
		url: `${currentNgrokUrl.replace('https://', 'wss://')}/media-stream`,
		track: 'both_tracks',
	});

	// Keep the call alive and provide user feedback
	response.say('Hello! Your call is connected to the voice transformer. You can now speak.');
	response.pause({ length: 30 });

	console.log('📄 TwiML Response:', response.toString());

	res.type('text/xml');
	res.send(response.toString());
});

// WebSocket for real-time audio streaming
io.on('connection', (socket) => {
	console.log('Client connected:', socket.id);

	socket.on('audio-stream', async (data: AudioStreamData) => {
		try {
			// Debug: Log audio sample size to detect chunking vs complete samples
			const audioBuffer = Buffer.from(data.audioData);
			const sampleSizeKB = (audioBuffer.length / 1024).toFixed(1);
			const sampleType = audioBuffer.length > 10000 ? 'COMPLETE_SAMPLE' : 'SMALL_CHUNK';

			console.log(`🎵 Audio received: ${sampleSizeKB}KB (${sampleType}) for voice ${data.voiceId}`);

			// Check if input audio has any actual content (not just silence)
			const audioSamples = new Int16Array(audioBuffer.buffer, audioBuffer.byteOffset, audioBuffer.byteLength / 2);
			let maxAmplitude = 0;
			let nonZeroSamples = 0;

			for (let i = 0; i < audioSamples.length; i++) {
				const amplitude = Math.abs(audioSamples[i]);
				if (amplitude > maxAmplitude) maxAmplitude = amplitude;
				if (amplitude > 100) nonZeroSamples++; // Count samples above noise floor
			}

			const audioLevel = ((maxAmplitude / 32767) * 100).toFixed(1); // Convert to percentage
			const contentPercent = ((nonZeroSamples / audioSamples.length) * 100).toFixed(1);

			console.log(`🎙️ Input audio analysis: Max level: ${audioLevel}%, Content: ${contentPercent}%`);

			if (maxAmplitude < 1000) {
				console.warn(`⚠️ Input audio is very quiet (max level: ${audioLevel}%) - this will result in silent output`);
			}

			// Transform the voice
			const transformedAudio = await voiceService.transformVoice(audioBuffer, data.voiceId);

			console.log(`✅ Voice transformation successful: ${(transformedAudio.length / 1024).toFixed(1)}KB output`);

			// Debug: Save transformed audio to file for manual inspection
			if (process.env.DEBUG_SAVE_AUDIO === 'true') {
				const fs = require('fs');
				const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
				const filename = `debug-transformed-${timestamp}.mp3`;
				fs.writeFileSync(filename, transformedAudio);
				console.log(`💾 Debug: Saved transformed audio to ${filename}`);
			}

			// Send transformed audio back as Buffer (Socket.io handles serialization)
			const response: TransformedAudioData = {
				audioData: transformedAudio,
				timestamp: Date.now(),
			};

			console.log(`📤 Sending ${(transformedAudio.length / 1024).toFixed(1)}KB transformed audio to client`);
			socket.emit('transformed-audio', response);
		} catch (error) {
			console.error('❌ Audio processing error:', error);
			socket.emit('error', { message: 'Audio processing failed' });
		}
	});

	socket.on('voice-settings', (settings: VoiceSettings) => {
		console.log('Voice settings updated:', settings);
		// Store voice settings for this socket
		(socket as any).voiceSettings = settings;
	});

	// Handle audio from web app (user's voice to be transformed)
	socket.on('outgoing-audio', async (data: { streamSid: string; audioBase64: string }) => {
		console.log('🎤 Received outgoing audio from web app for stream:', data.streamSid);

		const callSession = activeCalls.get(data.streamSid);
		if (callSession && callSession.streamingTransform) {
			// Send user's audio to ElevenLabs for voice transformation
			callSession.streamingTransform.sendAudio(data.audioBase64);
			console.log('🎵 Sent user audio to ElevenLabs for transformation');
		} else {
			console.warn('⚠️ No active call session found for stream:', data.streamSid);
		}
	});

	socket.on('disconnect', () => {
		console.log('Client disconnected:', socket.id);
	});
});

// Store active call sessions for bidirectional audio flow
const activeCalls = new Map<
	string,
	{
		twilioWs: WebSocket;
		streamSid: string;
		streamingTransform: any;
	}
>();

// Integrate WebSocket server into main HTTP server for Twilio Media Streams
const mediaStreamWss = new WebSocketServer({
	server: server,
	path: '/media-stream',
});

mediaStreamWss.on('connection', (ws: WebSocket) => {
	console.log('🎵 Twilio Media Stream connected');
	let streamSid: string | null = null;
	let streamingTransform: any = null;

	ws.on('message', async (message: WebSocket.Data) => {
		try {
			const data = JSON.parse(message.toString());
			console.log('📡 Media Stream event:', data.event);

			if (data.event === 'start') {
				console.log('🎙️ Media stream started:', data.start);
				streamSid = data.start.streamSid;

				// Create ElevenLabs streaming transformation when Twilio stream starts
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

					// Store the call session for web app communication
					if (streamSid) {
						activeCalls.set(streamSid, {
							twilioWs: ws,
							streamSid,
							streamingTransform,
						});
					}

					// Notify web app that call is connected
					io.emit('call-connected', {
						streamSid: streamSid,
						callDetails: data.start,
					});

					console.log('✅ ElevenLabs streaming transformation ready');
				} catch (error) {
					console.error('❌ Failed to create ElevenLabs streaming transformation:', error);
				}
			} else if (data.event === 'media') {
				// Forward incoming audio from called person to web app (so user can hear them)
				const audioBase64 = data.media.payload;

				// Send audio to web app via Socket.io for real-time playback
				io.emit('incoming-call-audio', {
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
					// Notify web app that call ended
					io.emit('call-ended', { streamSid });
				}
			}
		} catch (error) {
			console.error('❌ WebSocket message processing error:', error);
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
			// Notify web app that call ended
			io.emit('call-ended', { streamSid });
		}
	});

	ws.on('error', (error) => {
		console.error('❌ Media Stream WebSocket error:', error);
		if (streamingTransform) {
			streamingTransform.close();
			streamingTransform = null;
		}
		if (streamSid) {
			activeCalls.delete(streamSid);
			// Notify web app that call ended due to error
			io.emit('call-ended', { streamSid, error: error.message });
		}
	});
});

// Get available voices
app.get('/voices', async (req: Request, res: Response<VoicesResponse>) => {
	try {
		const voices = await voiceService.getAvailableVoices();
		res.json({ success: true, voices });
	} catch (error) {
		console.error('Error fetching voices:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
});

// Test voice endpoint
app.post('/test-voice', async (req: Request<{}, Buffer, VoiceTestRequest>, res: Response) => {
	try {
		const { voiceId, text } = req.body;
		const audioBuffer = await voiceService.testVoice(voiceId, text);

		res.set({
			'Content-Type': 'audio/mpeg',
			'Content-Length': audioBuffer.length.toString(),
		});
		res.send(audioBuffer);
	} catch (error) {
		console.error('Error testing voice:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
});

// Get usage statistics
app.get('/usage', async (req: Request, res: Response) => {
	try {
		const stats = await voiceService.getUsageStats();
		res.json({ success: true, stats });
	} catch (error) {
		console.error('Error fetching usage stats:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
});

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
	res.json({
		status: 'OK',
		timestamp: new Date().toISOString(),
		config: {
			twilioConfigured: config.twilio.accountSid !== 'your_twilio_account_sid_here',
			elevenlabsConfigured: config.elevenlabs.apiKey !== 'your_elevenlabs_api_key_here',
			ngrokConfigured: currentNgrokUrl !== 'https://your-ngrok-url.ngrok.io',
		},
	});
});

// Error handling middleware
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
	console.error('Server error:', error);
	res.status(500).json({ error: 'Internal server error' });
});

const PORT = config.server.port;
server.listen(PORT, async () => {
	console.log(`🚀 Server running on port ${PORT}`);
	console.log(`📡 Media Stream WebSocket integrated on same port`);

	const ngrokUrl = await getNgrokUrl();
	console.log(`🔗 Ngrok URL: ${ngrokUrl}`);
	console.log(`🪝 Twilio webhook URL: ${ngrokUrl}/voice-response`);
});

export { app, io, server };
