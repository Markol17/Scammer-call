import { useCallback, useEffect, useRef, useState } from 'react';
import { IncomingCallAudioData } from '../types';

interface LiveCallAudioProps {
	onSendAudio: (streamSid: string, audioBase64: string) => void;
	isConnected: boolean;
	isCallActive: boolean;
	currentStreamSid: string | null;
	onIncomingAudio: (handler: (data: IncomingCallAudioData) => void) => void;
}

// Custom μ-law decoder (replacing alawmulaw package)
function muLawToLinear(muLawByte: number): number {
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

function muLawToPCM(muLawData: Uint8Array): Int16Array {
	const pcmData = new Int16Array(muLawData.length);
	for (let i = 0; i < muLawData.length; i++) {
		pcmData[i] = muLawToLinear(muLawData[i]);
	}
	return pcmData;
}

export function LiveCallAudio({
	onSendAudio,
	isConnected,
	isCallActive,
	currentStreamSid,
	onIncomingAudio,
}: LiveCallAudioProps) {
	const [isRecording, setIsRecording] = useState<boolean>(false);
	const [volume, setVolume] = useState<number>(0.8);

	// Audio references
	const audioContextRef = useRef<AudioContext | null>(null);
	const streamRef = useRef<MediaStream | null>(null);

	// Initialize audio context
	useEffect(() => {
		const initAudioContext = async () => {
			try {
				audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
			} catch (error) {
				console.error('❌ Failed to initialize audio context:', error);
			}
		};

		initAudioContext();

		return () => {
			// Clear interval directly
			if (processingIntervalRef.current) {
				clearInterval(processingIntervalRef.current);
				processingIntervalRef.current = null;
			}
			if (audioContextRef.current) {
				audioContextRef.current.close();
			}
		};
	}, []);

	// Audio queue for smooth playback
	const audioQueueRef = useRef<Float32Array[]>([]);
	const nextPlayTimeRef = useRef<number>(0);
	const processingIntervalRef = useRef<number | null>(null);

	// Handle incoming audio from the called person with buffering
	const playIncomingAudio = useCallback(
		async (audioBase64: string) => {
			if (!audioContextRef.current) return;

			try {
				// Decode base64 to get μ-law audio data
				const binaryString = window.atob(audioBase64);
				const muLawData = new Uint8Array(binaryString.length);
				for (let i = 0; i < binaryString.length; i++) {
					muLawData[i] = binaryString.charCodeAt(i);
				}

				// Convert μ-law to 16-bit PCM using custom decoder
				const pcmInt16 = muLawToPCM(muLawData);

				// Convert Int16Array to Float32Array for Web Audio API (normalize to [-1, 1])
				const pcmFloat32 = new Float32Array(pcmInt16.length);
				for (let i = 0; i < pcmInt16.length; i++) {
					pcmFloat32[i] = pcmInt16[i] / 32768.0;
				}

				// Add to audio queue
				audioQueueRef.current.push(pcmFloat32);

				// Start processing interval if not already running
				if (!processingIntervalRef.current) {
					processingIntervalRef.current = setInterval(() => {
						processAudioQueue();
					}, 50);
					console.log('🔊 Started audio processing interval');
				}
			} catch (error) {
				console.error('❌ Error processing incoming audio:', error);
			}
		},
		[volume]
	);

	// Process audio queue (non-recursive)
	const processAudioQueue = useCallback(() => {
		if (!audioContextRef.current || audioQueueRef.current.length === 0) {
			return;
		}

		const sampleRate = 8000; // Twilio uses 8kHz
		const audioChunk = audioQueueRef.current.shift()!;

		// Create audio buffer for this chunk
		const audioBuffer = audioContextRef.current.createBuffer(1, audioChunk.length, sampleRate);
		audioBuffer.copyToChannel(audioChunk, 0);

		// Create source and gain nodes
		const source = audioContextRef.current.createBufferSource();
		const gainNode = audioContextRef.current.createGain();

		source.buffer = audioBuffer;
		gainNode.gain.value = volume;

		source.connect(gainNode);
		gainNode.connect(audioContextRef.current.destination);

		// Calculate timing for smooth playback
		const currentTime = audioContextRef.current.currentTime;
		const startTime = Math.max(currentTime, nextPlayTimeRef.current);
		const duration = audioBuffer.duration;

		// Schedule when this chunk should start
		source.start(startTime);

		// Update next play time for seamless continuation
		nextPlayTimeRef.current = startTime + duration;

		console.log(`🔊 Playing audio chunk: ${audioChunk.length} samples, ${duration.toFixed(3)}s`);
	}, [volume]);

	// Start recording user's microphone using raw PCM (same as testing mode)
	const startRecording = useCallback(async () => {
		if (!currentStreamSid) return;

		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					sampleRate: 8000, // Match Twilio's sample rate for real calls
					channelCount: 1,
					echoCancellation: true,
					noiseSuppression: true,
				},
			});

			streamRef.current = stream;

			// Use Web Audio API for raw PCM capture (same as testing mode)
			const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
			const source = audioContext.createMediaStreamSource(stream);
			const scriptProcessor = audioContext.createScriptProcessor(4096, 1, 1);

			source.connect(scriptProcessor);
			scriptProcessor.connect(audioContext.destination);

			scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
				if (currentStreamSid) {
					const inputBuffer = audioProcessingEvent.inputBuffer;
					const inputData = inputBuffer.getChannelData(0); // Get mono channel

					// Convert Float32Array to Int16Array (PCM 16-bit)
					const pcmData = new Int16Array(inputData.length);
					for (let i = 0; i < inputData.length; i++) {
						// Convert float [-1, 1] to int16 [-32768, 32767]
						pcmData[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32767));
					}

					// Convert to base64 for transmission
					const pcmBuffer = new Uint8Array(pcmData.buffer);
					const base64 = btoa(String.fromCharCode(...pcmBuffer));
					onSendAudio(currentStreamSid, base64);
				}
			};

			// Store processor reference for cleanup
			(audioContext as any).scriptProcessor = scriptProcessor;
			audioContextRef.current = audioContext;

			setIsRecording(true);
			console.log('🎤 Started recording microphone with raw PCM (8kHz)');
		} catch (error) {
			console.error('❌ Failed to start recording:', error);
		}
	}, [currentStreamSid, onSendAudio]);

	// Stop recording
	const stopRecording = useCallback(() => {
		// Close Web Audio API components
		if (audioContextRef.current) {
			// Disconnect script processor
			const scriptProcessor = (audioContextRef.current as any).scriptProcessor;
			if (scriptProcessor) {
				scriptProcessor.disconnect();
			}
			audioContextRef.current.close();
			audioContextRef.current = null;
		}

		// Stop media stream
		if (streamRef.current) {
			streamRef.current.getTracks().forEach((track) => track.stop());
			streamRef.current = null;
		}

		// Stop audio processing and clear queue
		if (processingIntervalRef.current) {
			clearInterval(processingIntervalRef.current);
			processingIntervalRef.current = null;
		}
		audioQueueRef.current = [];
		nextPlayTimeRef.current = 0;

		setIsRecording(false);
		console.log('🛑 Stopped recording microphone and cleared audio queue');
	}, []);

	// Set up incoming audio handler
	useEffect(() => {
		const handleIncomingAudio = (data: IncomingCallAudioData) => {
			if (data.streamSid === currentStreamSid && isCallActive) {
				playIncomingAudio(data.audioBase64);
			}
		};

		onIncomingAudio(handleIncomingAudio);
	}, [currentStreamSid, isCallActive, playIncomingAudio, onIncomingAudio]);

	// Clear audio queue when call becomes inactive
	useEffect(() => {
		if (!isCallActive) {
			if (processingIntervalRef.current) {
				clearInterval(processingIntervalRef.current);
				processingIntervalRef.current = null;
			}
			audioQueueRef.current = [];
			nextPlayTimeRef.current = 0;
			console.log('📞 Call ended - cleared audio queue');
		}
	}, [isCallActive]);

	return (
		<div className='bg-white rounded-lg shadow-md p-6 mb-6'>
			<h2 className='text-xl font-semibold mb-4'>🎙️ Live Call Audio</h2>

			{!isConnected && <div className='text-yellow-600 mb-4'>⚠️ Not connected to server</div>}

			{isCallActive ? (
				<div className='space-y-4'>
					<div className='flex items-center space-x-4'>
						<div className='flex items-center space-x-2'>
							<div className='w-3 h-3 bg-green-500 rounded-full animate-pulse'></div>
							<span className='text-green-600 font-medium'>Call Active</span>
						</div>
						<div className='text-sm text-gray-500'>Stream: {currentStreamSid}</div>
					</div>

					<div className='flex items-center space-x-4'>
						<button
							onClick={isRecording ? stopRecording : startRecording}
							className={`px-4 py-2 rounded-lg font-medium ${
								isRecording ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-blue-500 text-white hover:bg-blue-600'
							}`}>
							{isRecording ? '🛑 Stop Mic' : '🎤 Start Mic'}
						</button>

						{isRecording && (
							<div className='flex items-center space-x-2'>
								<div className='w-2 h-2 bg-red-500 rounded-full animate-pulse'></div>
								<span className='text-red-600 text-sm'>Recording</span>
							</div>
						)}
					</div>

					<div className='space-y-2'>
						<label className='block text-sm font-medium text-gray-700'>
							Speaker Volume: {Math.round(volume * 100)}%
						</label>
						<input
							type='range'
							min='0'
							max='1'
							step='0.1'
							value={volume}
							onChange={(e) => setVolume(parseFloat(e.target.value))}
							className='w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer'
						/>
					</div>
				</div>
			) : (
				<div className='text-gray-500'>📱 No active call. Make a call to enable live audio.</div>
			)}
		</div>
	);
}

export default LiveCallAudio;
