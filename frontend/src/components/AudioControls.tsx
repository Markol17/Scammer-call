import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAudio } from '../hooks/useAudio';
import { useSocket } from '../hooks/useSocket';
import { LogEntry, VoiceSettings } from '../types';

interface AudioControlsProps {
	isRecording: boolean;
	onRecordingChange: (isRecording: boolean) => void;
	voiceSettings: VoiceSettings;
	onLog: (message: string, type?: LogEntry['type']) => void;
	onStatus: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
}

export const AudioControls: React.FC<AudioControlsProps> = ({
	isRecording,
	onRecordingChange,
	voiceSettings,
	onLog,
	onStatus,
}) => {
	const [testVolume, setTestVolume] = useState(75);
	const [micPermission, setMicPermission] = useState<'unknown' | 'granted' | 'denied' | 'prompt'>('unknown');
	const [isTestingVoice, setIsTestingVoice] = useState(false);
	const [hasTransformedAudio, setHasTransformedAudio] = useState(false);

	const audioContextRef = useRef<AudioContext | null>(null);
	const { startRecording, stopRecording } = useAudio();
	const { sendAudioStream, onTransformedAudio } = useSocket();

	// Initialize Audio Context and check microphone permissions
	useEffect(() => {
		// Initialize AudioContext (keeping for future use)
		audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();

		// Resume AudioContext on user interaction (required by browsers)
		const resumeAudioContext = async () => {
			if (audioContextRef.current?.state === 'suspended') {
				await audioContextRef.current.resume();
			}
		};

		// Add click listener to resume audio context
		document.addEventListener('click', resumeAudioContext, { once: true });

		checkMicrophonePermission();

		return () => {
			document.removeEventListener('click', resumeAudioContext);
			if (audioContextRef.current) {
				audioContextRef.current.close();
			}
		};
	}, []);

	// Check microphone permission status
	const checkMicrophonePermission = useCallback(async () => {
		try {
			const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
			setMicPermission(result.state);

			result.onchange = () => {
				setMicPermission(result.state);
			};
		} catch (error) {
			// Fallback for browsers that don't support permissions API
			try {
				const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
				stream.getTracks().forEach((track) => track.stop());
				setMicPermission('granted');
			} catch {
				setMicPermission('denied');
			}
		}
	}, []);

	// Handle transformed audio playback
	React.useEffect(() => {
		const cleanup = onTransformedAudio(async (data) => {
			console.log('🎵 REACT: onTransformedAudio callback triggered');
			console.log('🎵 REACT: Received data structure:', {
				dataKeys: Object.keys(data),
				audioDataType: typeof data.audioData,
				audioDataConstructor: data.audioData?.constructor?.name,
				audioDataLength: data.audioData?.byteLength,
				timestamp: data.timestamp,
				fullDataStructure: data,
			});

			setHasTransformedAudio(true);
			setIsTestingVoice(false);
			onLog('✅ Voice transformation received! Analyzing data...', 'success');

			try {
				// Analyze audio format
				const audioBytes = new Uint8Array(data.audioData);
				const header = Array.from(audioBytes.slice(0, 12))
					.map((b) => b.toString(16).padStart(2, '0'))
					.join(' ');

				// Detect audio format
				let detectedFormat = 'unknown';
				if (audioBytes[0] === 0xff && (audioBytes[1] & 0xe0) === 0xe0) {
					detectedFormat = 'MP3';
				} else if (
					audioBytes[0] === 0x52 &&
					audioBytes[1] === 0x49 &&
					audioBytes[2] === 0x46 &&
					audioBytes[3] === 0x46
				) {
					detectedFormat = 'WAV';
				}

				console.log('🔍 Audio format analysis:', {
					size: `${(data.audioData.byteLength / 1024).toFixed(1)}KB`,
					detectedFormat,
					header,
					firstBytes: Array.from(audioBytes.slice(0, 8))
						.map((b) => b.toString(16).padStart(2, '0'))
						.join(' '),
				});

				// Try Web Audio API decoding first (more reliable)
				await playTransformedAudioWebAPI(data.audioData, detectedFormat);
				onStatus('success', 'Voice test completed - you should hear your transformed voice!');
			} catch (error) {
				console.error('🎵 REACT: Error in transformed audio handler:', error);
				onLog(
					`❌ Error playing transformed audio: ${error instanceof Error ? error.message : 'Unknown error'}`,
					'error'
				);
				onStatus('error', 'Could not play transformed audio');
			}
		});

		return cleanup;
	}, [onTransformedAudio, onLog, onStatus]);

	// Play transformed audio using Web Audio API (more reliable decoding)
	const playTransformedAudioWebAPI = useCallback(
		async (audioArrayBuffer: ArrayBuffer, detectedFormat: string) => {
			try {
				console.log(`🎵 Playing audio: ${(audioArrayBuffer.byteLength / 1024).toFixed(1)}KB (${detectedFormat})`);

				// Initialize audio context if needed
				if (!audioContextRef.current) {
					audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
				}

				const audioContext = audioContextRef.current;
				console.log('🎵 AudioContext sample rate:', audioContext.sampleRate);

				// Resume audio context if suspended (required by some browsers)
				if (audioContext.state === 'suspended') {
					await audioContext.resume();
				}

				// Decode the audio data using Web Audio API
				console.log('🔄 Decoding audio data...');
				const audioBuffer = await audioContext.decodeAudioData(audioArrayBuffer.slice(0));

				console.log('✅ Audio decoded successfully:', {
					sampleRate: audioBuffer.sampleRate,
					channels: audioBuffer.numberOfChannels,
					duration: audioBuffer.duration.toFixed(2) + 's',
					length: audioBuffer.length,
				});

				// Check for sample rate issues that cause "deep/slow" playback
				if (audioBuffer.sampleRate < 16000) {
					console.warn('⚠️ Low sample rate detected - this may cause deep/slow playback');
				} else if (audioBuffer.sampleRate >= 22000) {
					console.log('✅ High-quality sample rate detected');
				}

				// Create audio source and gain node
				const source = audioContext.createBufferSource();
				const gainNode = audioContext.createGain();

				source.buffer = audioBuffer;
				gainNode.gain.value = testVolume / 100;

				source.connect(gainNode);
				gainNode.connect(audioContext.destination);

				// Play the audio
				source.start();
				console.log('✅ Audio playing via Web Audio API');
			} catch (error) {
				console.error('❌ Web Audio API playback failed:', error);
				console.log('🔄 Falling back to HTML Audio element...');

				// Fallback to HTML Audio element
				await playTransformedAudioHTML(audioArrayBuffer, detectedFormat);
			}
		},
		[testVolume]
	);

	// Fallback: Play transformed audio using HTML Audio element
	const playTransformedAudioHTML = useCallback(
		async (audioArrayBuffer: ArrayBuffer, detectedFormat: string) => {
			try {
				console.log(`🎵 Fallback: Playing via HTML Audio (${detectedFormat})`);

				// Create blob with appropriate MIME type
				const mimeType = detectedFormat === 'WAV' ? 'audio/wav' : 'audio/mpeg';
				const audioBlob = new Blob([audioArrayBuffer], { type: mimeType });
				const audioUrl = URL.createObjectURL(audioBlob);
				const audio = new Audio();

				audio.volume = testVolume / 100;
				audio.src = audioUrl;

				// Clean up URL when done
				audio.addEventListener('ended', () => URL.revokeObjectURL(audioUrl));
				audio.addEventListener('error', () => {
					URL.revokeObjectURL(audioUrl);
					throw new Error('HTML Audio playback failed');
				});

				// Play the audio
				await audio.play();
				console.log('✅ Audio playing via HTML Audio element');
			} catch (error) {
				console.error('❌ HTML Audio playback error:', error);
				if (error instanceof Error && error.name === 'NotAllowedError') {
					throw new Error('Audio blocked by browser - click anywhere on the page first, then try again');
				}
				throw error;
			}
		},
		[testVolume]
	);

	// Log voice settings changes for debugging
	React.useEffect(() => {
		onLog(`Voice settings updated: Voice ID: ${voiceSettings.voiceId}`, 'info');
	}, [voiceSettings, onLog]);

	// Test voice transformation with complete audio sample
	const handleTestVoice = useCallback(async () => {
		if (micPermission !== 'granted') {
			onStatus('error', 'Microphone permission required for voice testing');
			return;
		}

		if (isRecording) {
			onStatus('warning', 'Please wait for current recording to finish');
			return;
		}

		setIsTestingVoice(true);
		setHasTransformedAudio(false);
		onStatus('info', 'Recording 3-second voice sample for testing...');
		onLog('🎙️ Recording voice sample for transformation test', 'info');

		try {
			const audioChunks: number[][] = [];

			// Start recording but collect all chunks
			await startRecording((audioData: number[]) => {
				audioChunks.push(audioData);
				onLog(`📊 Collected audio chunk: ${audioData.length} bytes`, 'info');
			});

			onRecordingChange(true);

			// Auto-stop after 3 seconds and process the complete sample
			setTimeout(() => {
				stopRecording();
				onRecordingChange(false);
				onLog('🔄 Processing complete voice sample...', 'info');
				onStatus('info', 'Processing complete voice sample...');

				// Combine all audio chunks into one complete sample
				const completeAudio = audioChunks.flat();
				onLog(`🎵 Sending complete sample: ${completeAudio.length} bytes`, 'info');

				// Send the complete audio sample for transformation
				sendAudioStream({
					audioData: completeAudio,
					voiceId: voiceSettings.voiceId,
				});
			}, 3000);
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			setIsTestingVoice(false);
			onStatus('error', `Voice test failed: ${errorMessage}`);
			onLog(`❌ Voice test failed: ${errorMessage}`, 'error');
		}
	}, [
		micPermission,
		isRecording,
		startRecording,
		stopRecording,
		sendAudioStream,
		voiceSettings.voiceId,
		onRecordingChange,
		onStatus,
		onLog,
	]);

	const handleVolumeChange = (volume: number) => {
		setTestVolume(volume);
		onLog(`Test playback volume: ${volume}%`, 'info');
	};

	const requestMicrophonePermission = useCallback(async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			stream.getTracks().forEach((track) => track.stop());
			setMicPermission('granted');
			onStatus('success', 'Microphone permission granted!');
		} catch (error) {
			setMicPermission('denied');
			onStatus('error', 'Microphone permission denied');
		}
	}, [onStatus]);

	// Test basic audio playback with a simple beep
	const testBasicAudio = useCallback(async () => {
		try {
			console.log('🎵 DEBUG: Testing basic audio playback...');
			onLog('🧪 Testing basic audio playback...', 'info');

			// Create a simple audio context beep to test if audio works at all
			if (!audioContextRef.current) {
				audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
			}

			// Resume audio context if suspended
			if (audioContextRef.current.state === 'suspended') {
				await audioContextRef.current.resume();
			}

			// Create a simple 440Hz beep for 0.5 seconds
			const oscillator = audioContextRef.current.createOscillator();
			const gainNode = audioContextRef.current.createGain();

			oscillator.connect(gainNode);
			gainNode.connect(audioContextRef.current.destination);

			oscillator.frequency.value = 440; // A4 note
			oscillator.type = 'sine';

			gainNode.gain.value = (testVolume / 100) * 0.1; // Quiet beep

			oscillator.start();
			oscillator.stop(audioContextRef.current.currentTime + 0.5);

			onLog('✅ Basic audio test completed - if you heard a beep, audio works!', 'success');
			console.log('🎵 DEBUG: Basic audio test completed');
		} catch (error) {
			console.error('🎵 DEBUG: Basic audio test failed:', error);
			onLog('❌ Basic audio test failed - audio might be blocked', 'error');
		}
	}, [testVolume, onLog]);

	// Get status indicators
	const getMicrophoneStatus = () => {
		switch (micPermission) {
			case 'granted':
				return { icon: '✅', text: 'Microphone Ready', class: 'success' };
			case 'denied':
				return { icon: '❌', text: 'Permission Denied', class: 'error' };
			case 'prompt':
				return { icon: '🔐', text: 'Permission Required', class: 'warning' };
			default:
				return { icon: '⏳', text: 'Checking...', class: 'warning' };
		}
	};

	const micStatus = getMicrophoneStatus();

	return (
		<div className='card'>
			<h2>🧪 Voice Testing & Setup</h2>
			<p className='card-subtitle'>Test your voice transformation before making calls</p>

			{/* Status Section */}
			<div className='status-section'>
				<div className={`status-item ${micStatus.class}`}>
					<span className='status-icon'>{micStatus.icon}</span>
					<span className='status-text'>{micStatus.text}</span>
					{(micPermission === 'denied' || micPermission === 'prompt') && (
						<button className='btn btn-sm btn-outline' onClick={requestMicrophonePermission}>
							Grant Permission
						</button>
					)}
				</div>

				{hasTransformedAudio && (
					<div className='status-item success'>
						<span className='status-icon'>🎭</span>
						<span className='status-text'>Voice transformation working!</span>
					</div>
				)}
			</div>

			{/* Main Test Button */}
			<div className='test-section'>
				<button
					className={`btn btn-primary btn-large ${isTestingVoice ? 'btn-loading' : ''}`}
					onClick={handleTestVoice}
					disabled={micPermission !== 'granted' || isTestingVoice || isRecording}>
					{isTestingVoice ? <>⏺️ Recording... (3s)</> : <>🎤 Test Voice Transformation</>}
				</button>

				{micPermission === 'granted' && !isTestingVoice && (
					<p className='test-instructions'>
						Click to record a complete 3-second sample, then hear your transformed voice
						<br />
						<small style={{ opacity: 0.8 }}>
							Note: Complete sample prevents choppy audio • MP3 playback for compatibility
						</small>
					</p>
				)}

				{micPermission !== 'granted' && (
					<p className='test-warning'>
						{micPermission === 'prompt'
							? 'Click "Grant Permission" to enable voice testing'
							: 'Microphone access required for voice testing'}
					</p>
				)}
			</div>

			{/* Volume Control for Test Playback */}
			<div className='volume-controls'>
				<label htmlFor='testVolume'>Test Playback Volume:</label>
				<div className='range-container'>
					<input
						type='range'
						id='testVolume'
						className='form-range'
						min='0'
						max='100'
						value={testVolume}
						onChange={(e) => handleVolumeChange(parseInt(e.target.value))}
					/>
					<span className='range-value'>{testVolume}%</span>
				</div>

				{/* Audio Test Button */}
				<div style={{ marginTop: '10px' }}>
					<button className='btn btn-sm btn-outline' onClick={testBasicAudio} type='button'>
						🔊 Test Audio
					</button>
					<small style={{ display: 'block', marginTop: '5px', opacity: 0.8 }}>
						Quick test to verify browser audio works
					</small>
				</div>
			</div>

			{/* Test Results */}
			{hasTransformedAudio && (
				<div className='test-results'>
					<div className='result-item success'>
						<strong>✅ Test Successful!</strong>
						<p>Your voice transformation is working. You're ready to make calls!</p>
					</div>
				</div>
			)}
		</div>
	);
};
