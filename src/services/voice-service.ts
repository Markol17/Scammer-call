import axios, { AxiosResponse } from 'axios';
import FormData from 'form-data';
import { AppConfig, SessionData, Voice, VoiceSettings, VoiceTransformationOptions } from '../types';

export class EnhancedVoiceTransformService {
	private config: AppConfig;
	private activeTransformations: Map<string, SessionData>;
	private voiceCache: Map<string, Voice[]>;

	constructor(config: AppConfig) {
		this.config = config;
		this.activeTransformations = new Map();
		this.voiceCache = new Map();
	}

	/**
	 * Transform voice using ElevenLabs API
	 * @param audioData - Raw audio data
	 * @param voiceId - ElevenLabs voice ID
	 * @param settings - Voice transformation settings
	 * @returns Transformed audio data
	 */
	async transformVoice(
		audioData: Buffer,
		voiceId: string = this.config.voice.defaultVoiceId,
		settings: Partial<VoiceSettings> = {}
	): Promise<Buffer> {
		// API key check
		if (!this.config.elevenlabs.apiKey || this.config.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
			console.warn('ElevenLabs API key not configured, returning original audio');
			return audioData;
		}

		// Skip if audio data is too small (less than 0.1 seconds at 8kHz)
		if (audioData.length < 800) {
			console.log('⏭️ Skipping voice transformation - audio too short:', audioData.length, 'bytes');
			return audioData;
		}

		return this.transformVoiceWithRetry(audioData, voiceId, settings, 3);
	}

	/**
	 * Transform voice with retry logic for rate limiting and temporary errors
	 */
	private async transformVoiceWithRetry(
		audioData: Buffer,
		voiceId: string,
		settings: Partial<VoiceSettings>,
		maxRetries: number
	): Promise<Buffer> {
		const { stability = 0.75, similarity_boost = 0.75, style = 0.0, use_speaker_boost = true } = settings;

		for (let attempt = 1; attempt <= maxRetries; attempt++) {
			try {
				// Debug logging
				console.log(`🎤 Voice transformation request (attempt ${attempt}/${maxRetries}):`);
				console.log('- Voice ID:', voiceId);
				console.log('- Audio buffer size:', audioData.length, 'bytes');
				console.log('- Voice settings:', { stability, similarity_boost, style, use_speaker_boost });

				// Create proper WAV header for the audio data
				const wavBuffer = this.createWavBuffer(audioData);

				// Convert audio data to the format expected by ElevenLabs
				const formData = new FormData();

				// Append audio data as buffer with proper WAV format
				formData.append('audio', wavBuffer, {
					filename: 'input.wav',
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

				const requestUrl = `${this.config.elevenlabs.baseUrl}/speech-to-speech/${voiceId}`;
				console.log('- Request URL:', requestUrl);

				const response: AxiosResponse<ArrayBuffer> = await axios.post(requestUrl, formData, {
					headers: {
						Accept: 'audio/mpeg',
						'xi-api-key': this.config.elevenlabs.apiKey,
						...formData.getHeaders(),
					},
					responseType: 'arraybuffer',
					timeout: 10000, // 10 second timeout
				});

				console.log('✅ Voice transformation successful, received', response.data.byteLength, 'bytes');
				return Buffer.from(response.data);
			} catch (error) {
				const isLastAttempt = attempt === maxRetries;

				if (axios.isAxiosError(error) && error.response) {
					const status = error.response.status;
					console.error(`❌ Voice transformation error (attempt ${attempt}/${maxRetries}):`, error.message);
					console.error('- Status:', status, error.response.statusText);

					// Handle specific error types
					if (status === 401) {
						console.error('- API key unauthorized - possibly rate limited');
					} else if (status === 429) {
						console.error('- Rate limit exceeded');
					} else if (status === 400) {
						console.error('- Bad request - invalid audio format or parameters');
					} else if (status >= 500) {
						console.error('- Server error');
					}

					console.error('- Request URL:', error.config?.url);

					// Retry for rate limiting (429), auth errors (401), or server errors (5xx)
					if ((status === 429 || status === 401 || status >= 500) && !isLastAttempt) {
						const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 5000); // Exponential backoff, max 5 seconds
						console.log(`⏳ Retrying in ${delayMs}ms...`);
						await new Promise((resolve) => setTimeout(resolve, delayMs));
						continue; // Retry
					}
				} else {
					console.error(
						`❌ Voice transformation network error (attempt ${attempt}/${maxRetries}):`,
						(error as Error).message
					);

					// Retry network errors
					if (!isLastAttempt) {
						const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
						console.log(`⏳ Retrying in ${delayMs}ms...`);
						await new Promise((resolve) => setTimeout(resolve, delayMs));
						continue; // Retry
					}
				}

				// If we reach here, either it's the last attempt or a non-retryable error
				if (isLastAttempt) {
					console.error('🚫 All retry attempts failed, returning original audio');
				}
				return audioData; // Return original audio if all retries fail
			}
		}

		// This should never be reached, but TypeScript requires it
		return audioData;
	}

	/**
	 * Create a proper WAV file buffer from raw audio data
	 */
	private createWavBuffer(audioData: Buffer): Buffer {
		const sampleRate = 8000; // Twilio sends 8kHz audio
		const numChannels = 1; // Mono
		const bitsPerSample = 16; // 16-bit

		// Convert μ-law to PCM (simplified conversion)
		const pcmData = this.muLawToPCM(audioData);

		// Create WAV header
		const wavHeader = Buffer.alloc(44);
		let offset = 0;

		// RIFF header
		wavHeader.write('RIFF', offset);
		offset += 4;
		wavHeader.writeUInt32LE(36 + pcmData.length, offset);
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
		wavHeader.writeUInt32LE(pcmData.length, offset);

		return Buffer.concat([wavHeader, pcmData]);
	}

	/**
	 * Convert μ-law encoded audio to PCM
	 */
	private muLawToPCM(muLawData: Buffer): Buffer {
		const pcmData = Buffer.alloc(muLawData.length * 2); // 16-bit PCM

		for (let i = 0; i < muLawData.length; i++) {
			const muLawByte = muLawData[i];
			// Simplified μ-law to linear conversion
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
	 * Transform text to speech with specified voice
	 * @param text - Text to convert to speech
	 * @param voiceId - ElevenLabs voice ID
	 * @param settings - Voice settings
	 * @returns Audio buffer
	 */
	async textToSpeech(
		text: string,
		voiceId: string = this.config.voice.defaultVoiceId,
		settings: Partial<VoiceSettings> = {}
	): Promise<Buffer> {
		try {
			if (!this.config.elevenlabs.apiKey || this.config.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
				throw new Error('ElevenLabs API key not configured');
			}

			const { stability = 0.75, similarity_boost = 0.75, style = 0.0, use_speaker_boost = true } = settings;

			const response: AxiosResponse<ArrayBuffer> = await axios.post(
				`${this.config.elevenlabs.baseUrl}/text-to-speech/${voiceId}`,
				{
					text,
					voice_settings: {
						stability,
						similarity_boost,
						style,
						use_speaker_boost,
					},
				},
				{
					headers: {
						Accept: 'audio/mpeg',
						'Content-Type': 'application/json',
						'xi-api-key': this.config.elevenlabs.apiKey,
					},
					responseType: 'arraybuffer',
				}
			);

			return Buffer.from(response.data);
		} catch (error) {
			console.error('Text-to-speech error:', (error as Error).message);
			throw error;
		}
	}

	/**
	 * Get available voices from ElevenLabs
	 * @returns Array of available voices
	 */
	async getAvailableVoices(): Promise<Voice[]> {
		try {
			if (!this.config.elevenlabs.apiKey || this.config.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
				// Return default voices if API key not configured
				return Object.entries(this.config.voice.availableVoices).map(([name, id]) => ({
					voice_id: id,
					name: name.charAt(0).toUpperCase() + name.slice(1),
					category: 'premade',
				}));
			}

			const response: AxiosResponse<{ voices: Voice[] }> = await axios.get(`${this.config.elevenlabs.baseUrl}/voices`, {
				headers: {
					'xi-api-key': this.config.elevenlabs.apiKey,
				},
			});

			return response.data.voices;
		} catch (error) {
			console.error('Error fetching voices:', (error as Error).message);
			// Return default voices on error
			return Object.entries(this.config.voice.availableVoices).map(([name, id]) => ({
				voice_id: id,
				name: name.charAt(0).toUpperCase() + name.slice(1),
				category: 'premade',
			}));
		}
	}

	/**
	 * Clone a voice from audio samples
	 * @param name - Name for the cloned voice
	 * @param audioSamples - Audio samples for cloning
	 * @param description - Description of the voice
	 * @returns Cloned voice information
	 */
	async cloneVoice(name: string, audioSamples: Buffer[], description: string = ''): Promise<any> {
		try {
			if (!this.config.elevenlabs.apiKey || this.config.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
				throw new Error('ElevenLabs API key not configured');
			}

			const formData = new FormData();
			formData.append('name', name);
			formData.append('description', description);

			// Add audio files
			audioSamples.forEach((sample, index) => {
				const audioBlob = new Blob([sample], { type: 'audio/wav' });
				formData.append('files', audioBlob, `sample_${index}.wav`);
			});

			const response: AxiosResponse<any> = await axios.post(`${this.config.elevenlabs.baseUrl}/voices/add`, formData, {
				headers: {
					Accept: 'application/json',
					'xi-api-key': this.config.elevenlabs.apiKey,
					'Content-Type': 'multipart/form-data',
				},
			});

			return response.data;
		} catch (error) {
			console.error('Voice cloning error:', (error as Error).message);
			throw error;
		}
	}

	/**
	 * Real-time voice transformation for streaming
	 * @param audioChunk - Audio chunk for real-time processing
	 * @param sessionId - Session identifier
	 * @param options - Transformation options
	 * @returns Transformed audio chunk
	 */
	async realTimeTransform(
		audioChunk: Buffer,
		sessionId: string,
		options: VoiceTransformationOptions = {}
	): Promise<Buffer> {
		try {
			// For real-time processing, we need to handle streaming differently
			// This is a simplified implementation - in production, you'd want
			// to use WebRTC or streaming APIs for lower latency

			const {
				voiceId = this.config.voice.defaultVoiceId,
				bufferSize = 1024,
				targetLatency = 100, // ms
				settings = {},
			} = options;

			// Store chunks in session buffer
			if (!this.activeTransformations.has(sessionId)) {
				this.activeTransformations.set(sessionId, {
					buffer: Buffer.alloc(0),
					lastProcessed: Date.now(),
					settings: options,
				});
			}

			const session = this.activeTransformations.get(sessionId)!;
			session.buffer = Buffer.concat([session.buffer, audioChunk]);

			// Process when buffer is large enough or enough time has passed
			const timeSinceLastProcess = Date.now() - session.lastProcessed;

			if (session.buffer.length >= bufferSize || timeSinceLastProcess >= targetLatency) {
				const processBuffer = session.buffer;
				session.buffer = Buffer.alloc(0);
				session.lastProcessed = Date.now();

				// Transform the accumulated audio
				return await this.transformVoice(processBuffer, voiceId, settings);
			}

			// Return empty buffer if not ready to process
			return Buffer.alloc(0);
		} catch (error) {
			console.error('Real-time transformation error:', (error as Error).message);
			return audioChunk; // Return original on error
		}
	}

	/**
	 * Clean up session data
	 * @param sessionId - Session to clean up
	 */
	cleanupSession(sessionId: string): void {
		this.activeTransformations.delete(sessionId);
	}

	/**
	 * Test voice with sample text
	 * @param voiceId - Voice ID to test
	 * @param text - Test text (optional)
	 * @returns Audio buffer of test speech
	 */
	async testVoice(
		voiceId: string,
		text: string = 'Hello, this is a test of the voice transformation system.'
	): Promise<Buffer> {
		return await this.textToSpeech(text, voiceId);
	}

	/**
	 * Get voice usage statistics
	 * @returns Usage statistics
	 */
	async getUsageStats(): Promise<any> {
		try {
			if (!this.config.elevenlabs.apiKey || this.config.elevenlabs.apiKey === 'your_elevenlabs_api_key_here') {
				return { error: 'API key not configured' };
			}

			const response: AxiosResponse<any> = await axios.get(`${this.config.elevenlabs.baseUrl}/user`, {
				headers: {
					'xi-api-key': this.config.elevenlabs.apiKey,
				},
			});

			return response.data;
		} catch (error) {
			console.error('Error fetching usage stats:', (error as Error).message);
			return { error: (error as Error).message };
		}
	}
}
