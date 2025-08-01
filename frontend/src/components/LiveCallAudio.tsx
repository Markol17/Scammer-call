import * as alawmulaw from 'alawmulaw';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IncomingCallAudioData } from '../types';

interface LiveCallAudioProps {
	onSendAudio: (streamSid: string, audioBase64: string) => void;
	isConnected: boolean;
	isCallActive: boolean;
	currentStreamSid: string | null;
	onIncomingAudio: (handler: (data: IncomingCallAudioData) => void) => void;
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
	const mediaRecorderRef = useRef<MediaRecorder | null>(null);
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
			if (audioContextRef.current) {
				audioContextRef.current.close();
			}
		};
	}, []);

	// Handle incoming audio from the called person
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

				// Convert μ-law to 16-bit PCM using the alawmulaw library
				const pcmInt16 = alawmulaw.mulaw.decode(muLawData);

				// Convert Int16Array to Float32Array for Web Audio API (normalize to [-1, 1])
				const pcmFloat32 = new Float32Array(pcmInt16.length);
				for (let i = 0; i < pcmInt16.length; i++) {
					pcmFloat32[i] = pcmInt16[i] / 32768.0;
				}

				// Create audio buffer
				const sampleRate = 8000; // Twilio uses 8kHz
				const numChannels = 1; // Mono
				const audioBuffer = audioContextRef.current.createBuffer(numChannels, pcmFloat32.length, sampleRate);
				audioBuffer.copyToChannel(pcmFloat32, 0);

				// Create source and gain nodes
				const source = audioContextRef.current.createBufferSource();
				const gainNode = audioContextRef.current.createGain();

				source.buffer = audioBuffer;
				gainNode.gain.value = volume;

				source.connect(gainNode);
				gainNode.connect(audioContextRef.current.destination);

				source.start();
			} catch (error) {
				console.error('❌ Error playing incoming audio:', error);
			}
		},
		[volume]
	);

	// Start recording user's microphone
	const startRecording = useCallback(async () => {
		if (!currentStreamSid) return;

		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					sampleRate: 8000,
					channelCount: 1,
					echoCancellation: true,
					noiseSuppression: true,
				},
			});

			streamRef.current = stream;

			const mediaRecorder = new MediaRecorder(stream, {
				mimeType: 'audio/webm;codecs=opus',
			});

			mediaRecorderRef.current = mediaRecorder;

			mediaRecorder.ondataavailable = (event) => {
				if (event.data.size > 0 && currentStreamSid) {
					// Convert audio blob to base64
					const reader = new FileReader();
					reader.onload = () => {
						const arrayBuffer = reader.result as ArrayBuffer;
						const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
						onSendAudio(currentStreamSid, base64);
					};
					reader.readAsArrayBuffer(event.data);
				}
			};

			// Record in small chunks for real-time streaming
			mediaRecorder.start(100); // 100ms chunks
			setIsRecording(true);

			console.log('🎤 Started recording microphone');
		} catch (error) {
			console.error('❌ Failed to start recording:', error);
		}
	}, [currentStreamSid, onSendAudio]);

	// Stop recording
	const stopRecording = useCallback(() => {
		if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
			mediaRecorderRef.current.stop();
		}

		if (streamRef.current) {
			streamRef.current.getTracks().forEach((track) => track.stop());
			streamRef.current = null;
		}

		setIsRecording(false);
		console.log('🛑 Stopped recording microphone');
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
