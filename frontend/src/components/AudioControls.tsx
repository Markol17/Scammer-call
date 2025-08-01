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
	const { sendAudioStream, updateVoiceSettings, onTransformedAudio } = useSocket();

	// Initialize Audio Context
	useEffect(() => {
		audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
		checkMicrophonePermission();

		return () => {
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
			setHasTransformedAudio(true);
			setIsTestingVoice(false);
			onLog('✅ Voice transformation successful! Playing audio...', 'success');

			try {
				// Convert ArrayBuffer to base64 for playback
				const base64Audio = arrayBufferToBase64(data.audioData);
				await playTransformedAudio(base64Audio);
				onStatus('success', 'Voice test completed - you can hear your transformed voice!');
			} catch (error) {
				onLog('❌ Error playing transformed audio', 'error');
				onStatus('error', 'Could not play transformed audio');
			}
		});

		return cleanup;
	}, [onTransformedAudio, onLog, onStatus]);

	// Helper function to convert ArrayBuffer to base64
	const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
		const bytes = new Uint8Array(buffer);
		let binary = '';
		for (let i = 0; i < bytes.byteLength; i++) {
			binary += String.fromCharCode(bytes[i]);
		}
		return window.btoa(binary);
	};

	// Play transformed audio
	const playTransformedAudio = useCallback(
		async (audioBase64: string) => {
			if (!audioContextRef.current) return;

			try {
				// Decode base64 to array buffer
				const binaryString = window.atob(audioBase64);
				const bytes = new Uint8Array(binaryString.length);
				for (let i = 0; i < binaryString.length; i++) {
					bytes[i] = binaryString.charCodeAt(i);
				}

				// Create audio buffer and play
				const audioBuffer = await audioContextRef.current.decodeAudioData(bytes.buffer);
				const source = audioContextRef.current.createBufferSource();
				const gainNode = audioContextRef.current.createGain();

				source.buffer = audioBuffer;
				gainNode.gain.value = testVolume / 100;

				source.connect(gainNode);
				gainNode.connect(audioContextRef.current.destination);

				source.start();
			} catch (error) {
				console.error('Error playing transformed audio:', error);
				throw error;
			}
		},
		[testVolume]
	);

	// Update voice settings when they change
	React.useEffect(() => {
		updateVoiceSettings(voiceSettings);
		onLog(`Voice settings updated: Voice ID: ${voiceSettings.voiceId}`, 'info');
	}, [voiceSettings, updateVoiceSettings, onLog]);

	// Test voice transformation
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
			await startRecording((audioData: number[]) => {
				// Send audio data to server for voice transformation
				sendAudioStream({
					audioData,
					voiceId: voiceSettings.voiceId,
				});
			});

			onRecordingChange(true);

			// Auto-stop after 3 seconds
			setTimeout(() => {
				stopRecording();
				onRecordingChange(false);
				onLog('🔄 Processing voice transformation...', 'info');
				onStatus('info', 'Processing voice transformation...');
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
					<p className='test-instructions'>Click to record a 3-second sample and hear your transformed voice</p>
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
