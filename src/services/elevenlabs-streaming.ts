import axios, { AxiosResponse } from 'axios';
import FormData from 'form-data';
import { Readable } from 'stream';
import { AppConfig, VoiceSettings } from '../types';

/**
 * ElevenLabs Streaming Speech-to-Speech Service
 * Uses the /v1/speech-to-speech/:voice_id/stream endpoint for real-time voice transformation
 */
export class ElevenLabsStreamingService {
	private config: AppConfig;

	constructor(config: AppConfig) {
		this.config = config;
	}

	/**
	 * Create a streaming speech-to-speech transformation
	 * Optimized for real-time audio processing with Twilio
	 */
	async createStreamingTransformation(
		voiceId: string = this.config.voice.defaultVoiceId,
		settings: Partial<VoiceSettings> = {}
	): Promise<{
		sendAudio: (audioBase64: string) => void;
		onAudio: (callback: (audioBase64: string) => void) => void;
		close: () => void;
	}> {
		// API key check
		if (!this.config.elevenlabs.apiKey || this.config.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
			throw new Error('ElevenLabs API key not configured');
		}

		const { stability = 0.75, similarity_boost = 0.75, style = 0.0, use_speaker_boost = true } = settings;

		console.log('🎤 Creating ElevenLabs streaming transformation:');
		console.log('- Voice ID:', voiceId);
		console.log('- Voice settings:', { stability, similarity_boost, style, use_speaker_boost });

		// Create a readable stream for audio input
		const audioStream = new Readable({
			read() {}, // No-op, we'll push data manually
		});

		// Prepare the streaming request
		const formData = new FormData();
		formData.append('audio', audioStream, {
			filename: 'audio.wav',
			contentType: 'audio/wav',
		});

		// Voice settings
		formData.append(
			'voice_settings',
			JSON.stringify({
				stability,
				similarity_boost,
				style,
				use_speaker_boost,
			})
		);

		// Model optimized for streaming with low latency
		formData.append('model_id', 'eleven_multilingual_sts_v2');

		// Use μ-law format for Twilio compatibility and lower latency
		const requestUrl = `${this.config.elevenlabs.baseUrl}/speech-to-speech/${voiceId}/stream`;
		console.log('- Request URL:', requestUrl);

		// Storage for audio callback
		let audioCallback: ((audioBase64: string) => void) | null = null;
		let isActive = true;

		// Make the streaming request
		const streamingRequest = axios.post(requestUrl, formData, {
			headers: {
				Accept: 'audio/mpeg',
				'xi-api-key': this.config.elevenlabs.apiKey,
				...formData.getHeaders(),
			},
			responseType: 'stream',
			params: {
				optimize_streaming_latency: 3, // Max latency optimizations
				output_format: 'ulaw_8000', // μ-law 8kHz format for Twilio
				enable_logging: false, // Disable for better performance
			},
			timeout: 30000, // 30 second timeout
		});

		// Handle the streaming response
		streamingRequest
			.then((response: AxiosResponse<Readable>) => {
				console.log('✅ ElevenLabs streaming connection established');

				// Buffer to accumulate audio chunks
				let audioBuffer = Buffer.alloc(0);

				response.data.on('data', (chunk: Buffer) => {
					if (!isActive) return;

					// Accumulate audio data
					audioBuffer = Buffer.concat([audioBuffer, chunk]);

					// Send audio chunks when we have enough data (e.g., 1KB chunks)
					while (audioBuffer.length >= 1024) {
						const audioChunk = audioBuffer.slice(0, 1024);
						audioBuffer = audioBuffer.slice(1024);

						// Convert to base64 and send to callback
						if (audioCallback) {
							const audioBase64 = audioChunk.toString('base64');
							audioCallback(audioBase64);
							console.log('🎵 Sent transformed audio chunk:', audioBase64.length, 'chars');
						}
					}
				});

				response.data.on('end', () => {
					console.log('🔚 ElevenLabs streaming ended');
					// Send any remaining audio data
					if (audioBuffer.length > 0 && audioCallback) {
						const audioBase64 = audioBuffer.toString('base64');
						audioCallback(audioBase64);
					}
				});

				response.data.on('error', (error: Error) => {
					console.error('❌ ElevenLabs streaming error:', error);
				});
			})
			.catch((error) => {
				console.error('❌ Failed to establish ElevenLabs streaming:', error.message);
				if (axios.isAxiosError(error) && error.response) {
					console.error('- Status:', error.response.status, error.response.statusText);
				}
			});

		// Return the streaming interface
		return {
			/**
			 * Send audio data to the stream (base64 encoded)
			 */
			sendAudio: (audioBase64: string) => {
				if (!isActive) {
					console.warn('⚠️ Stream is closed, ignoring audio data');
					return;
				}

				try {
					// Convert base64 to buffer and push to stream
					const audioBuffer = Buffer.from(audioBase64, 'base64');

					// Convert μ-law to PCM for ElevenLabs (if needed)
					const pcmBuffer = this.muLawToPCM(audioBuffer);
					const wavBuffer = this.createWavBuffer(pcmBuffer);

					audioStream.push(wavBuffer);
					console.log('🎤 Sent audio to ElevenLabs stream:', audioBase64.length, 'chars');
				} catch (error) {
					console.error('❌ Error sending audio to stream:', error);
				}
			},

			/**
			 * Set callback for receiving transformed audio
			 */
			onAudio: (callback: (audioBase64: string) => void) => {
				audioCallback = callback;
			},

			/**
			 * Close the streaming connection
			 */
			close: () => {
				console.log('🔌 Closing ElevenLabs streaming connection');
				isActive = false;
				audioCallback = null;
				audioStream.push(null); // End the stream
			},
		};
	}

	/**
	 * Convert μ-law encoded audio to PCM (same as the existing service)
	 */
	private muLawToPCM(muLawData: Buffer): Buffer {
		const pcmData = Buffer.alloc(muLawData.length * 2); // 16-bit PCM

		for (let i = 0; i < muLawData.length; i++) {
			const muLawByte = muLawData[i];
			const linear = this.muLawToLinear(muLawByte);
			pcmData.writeInt16LE(linear, i * 2);
		}

		return pcmData;
	}

	/**
	 * Convert single μ-law byte to linear PCM value
	 */
	private muLawToLinear(muLawByte: number): number {
		const BIAS = 0x84;
		const CLIP = 32635;

		muLawByte = ~muLawByte;
		const sign = muLawByte & 0x80 ? -1 : 1;
		const exponent = (muLawByte >> 4) & 0x07;
		const mantissa = muLawByte & 0x0f;

		let sample = mantissa << (exponent + 3);
		sample += BIAS;
		if (exponent !== 0) {
			sample += 1 << (exponent + 2);
		}

		return sign * Math.min(sample, CLIP);
	}

	/**
	 * Create a proper WAV file buffer from raw audio data
	 */
	private createWavBuffer(audioData: Buffer): Buffer {
		const sampleRate = 8000; // Twilio sends 8kHz audio
		const numChannels = 1; // Mono
		const bitsPerSample = 16; // 16-bit

		// Create WAV header
		const wavHeader = Buffer.alloc(44);
		let offset = 0;

		// RIFF header
		wavHeader.write('RIFF', offset);
		offset += 4;
		wavHeader.writeUInt32LE(36 + audioData.length, offset);
		offset += 4;
		wavHeader.write('WAVE', offset);
		offset += 4;

		// fmt chunk
		wavHeader.write('fmt ', offset);
		offset += 4;
		wavHeader.writeUInt32LE(16, offset);
		offset += 4; // PCM format chunk size
		wavHeader.writeUInt16LE(1, offset);
		offset += 2; // PCM format
		wavHeader.writeUInt16LE(numChannels, offset);
		offset += 2;
		wavHeader.writeUInt32LE(sampleRate, offset);
		offset += 4;
		wavHeader.writeUInt32LE((sampleRate * numChannels * bitsPerSample) / 8, offset);
		offset += 4;
		wavHeader.writeUInt16LE((numChannels * bitsPerSample) / 8, offset);
		offset += 2;
		wavHeader.writeUInt16LE(bitsPerSample, offset);
		offset += 2;

		// data chunk
		wavHeader.write('data', offset);
		offset += 4;
		wavHeader.writeUInt32LE(audioData.length, offset);

		return Buffer.concat([wavHeader, audioData]);
	}
}
