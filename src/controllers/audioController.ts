import fs from 'fs';
import WebSocket from 'ws';
import config from '../config';
import { ElevenLabsStreamingService } from '../services/elevenlabs-streaming';
import { AudioStreamData, TransformedAudioData } from '../types';
import { broadcastToConnections } from '../utils/websocket';
import { getVoiceService } from './voiceController';

// ElevenLabs streaming service
const elevenLabsStreaming = new ElevenLabsStreamingService(config);

// Store active call sessions for bidirectional audio flow
export const activeCalls = new Map<
	string,
	{
		streamSid: string;
		streamingTransform: any;
	}
>();

/**
 * Create WAV header for PCM data (16kHz, 16-bit, mono)
 */
function createWavHeader(dataLength: number): Buffer {
	const header = Buffer.alloc(44);
	let offset = 0;

	// RIFF header
	header.write('RIFF', offset);
	offset += 4;
	header.writeUInt32LE(36 + dataLength, offset);
	offset += 4;
	header.write('WAVE', offset);
	offset += 4;

	// fmt chunk
	header.write('fmt ', offset);
	offset += 4;
	header.writeUInt32LE(16, offset);
	offset += 4; // PCM format chunk size
	header.writeUInt16LE(1, offset);
	offset += 2; // PCM format
	header.writeUInt16LE(1, offset);
	offset += 2; // Mono
	header.writeUInt32LE(16000, offset);
	offset += 4; // 16kHz sample rate
	header.writeUInt32LE(32000, offset);
	offset += 4; // 16000 * 1 * 16/8 = 32000 byte rate
	header.writeUInt16LE(2, offset);
	offset += 2; // 1 * 16/8 = 2 block align
	header.writeUInt16LE(16, offset);
	offset += 2; // 16-bit

	// data chunk
	header.write('data', offset);
	offset += 4;
	header.writeUInt32LE(dataLength, offset);

	return header;
}

/**
 * Handle audio stream from web app
 */
export async function handleAudioStream(data: AudioStreamData, webAppConnections: Set<WebSocket>): Promise<void> {
	try {
		const voiceService = getVoiceService();

		// Debug: Log audio sample size to detect chunking vs complete samples
		const audioBuffer = Buffer.from(data.audioData);
		const sampleSizeKB = (audioBuffer.length / 1024).toFixed(1);
		const sampleType = audioBuffer.length > 10000 ? 'COMPLETE_SAMPLE' : 'SMALL_CHUNK';

		console.log(`🎵 Audio received: ${sampleSizeKB}KB (${sampleType}) for voice ${data.voiceId}`);

		// Check if input audio has any actual content (not just silence)
		// Frontend now sends raw PCM data as Uint8Array from Int16Array buffer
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

		// Debug: Save raw PCM audio to WAV file for manual inspection (if enabled)
		if (process.env.DEBUG_SAVE_AUDIO === 'true') {
			const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
			const inputFilename = `debug-input-${timestamp}.wav`;
			const wavHeader = createWavHeader(audioBuffer.length);
			const wavFile = Buffer.concat([wavHeader, audioBuffer]);
			fs.writeFileSync(inputFilename, wavFile);
			console.log(`💾 Debug: Saved raw PCM audio to ${inputFilename} (${(wavFile.length / 1024).toFixed(1)}KB)`);
		}

		console.log(`✅ Frontend now sends raw PCM audio data!`);

		// Transform the voice
		const transformedAudio = await voiceService.transformVoice(audioBuffer, data.voiceId);

		console.log(`✅ Voice transformation successful: ${(transformedAudio.length / 1024).toFixed(1)}KB output`);

		// Debug: Save transformed audio to file for manual inspection (if enabled)
		if (process.env.DEBUG_SAVE_AUDIO === 'true') {
			const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
			const filename = `debug-transformed-${timestamp}.mp3`;
			fs.writeFileSync(filename, transformedAudio);
			console.log(`💾 Debug: Saved transformed audio to ${filename}`);
		}

		// Send transformed audio back as Buffer
		const response: TransformedAudioData = {
			audioData: transformedAudio,
			timestamp: Date.now(),
		};

		console.log(`📤 Sending ${(transformedAudio.length / 1024).toFixed(1)}KB transformed audio to client`);
		broadcastToConnections(webAppConnections, 'transformed-audio', response);
	} catch (error) {
		console.error('❌ Audio processing error:', error);
		broadcastToConnections(webAppConnections, 'error', { message: 'Audio processing failed' });
	}
}

/**
 * Handle outgoing audio from web app (for live calls)
 */
export async function handleOutgoingAudio(data: { streamSid: string; audioBase64: string }): Promise<void> {
	console.log('🎤 Received outgoing audio from web app for stream:', data.streamSid);

	const callSession = activeCalls.get(data.streamSid);
	if (callSession && callSession.streamingTransform) {
		// Send user's audio to ElevenLabs for voice transformation
		callSession.streamingTransform.sendAudio(data.audioBase64);
		console.log('🎵 Sent user audio to ElevenLabs for transformation');
	} else {
		console.warn('⚠️ No active call session found for stream:', data.streamSid);
	}
}

/**
 * Get the ElevenLabs streaming service instance
 */
export function getElevenLabsStreaming(): ElevenLabsStreamingService {
	return elevenLabsStreaming;
}
