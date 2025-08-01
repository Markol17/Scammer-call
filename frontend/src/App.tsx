import React, { useCallback, useEffect, useState } from 'react';
import { ActivityLog } from './components/ActivityLog';
import { AudioControls } from './components/AudioControls';
import { CallControls } from './components/CallControls';
import { Header } from './components/Header';
import { LiveCallAudio } from './components/LiveCallAudio';
import { RealtimeMonitor } from './components/RealtimeMonitor';
import { StatusMessage } from './components/StatusMessage';
import { VoiceSettings } from './components/VoiceSettings';
import { useLiveCall } from './hooks/useLiveCall';
import { useSocket } from './hooks/useSocket';
import { ApiService } from './services/api';
import { AppState, IncomingCallAudioData, LogEntry } from './types';

const App: React.FC = () => {
	const [appState, setAppState] = useState<AppState>({
		isRecording: false,
		isConnected: false,
		connectionStatus: { server: false, twilio: false },
		voiceSettings: {
			voiceId: '21m00Tcm4TlvDq8ikWAM',
			stability: 0.75,
			clarity: 0.75,
		},
		logs: [],
		availableVoices: [],
	});

	const [statusMessage, setStatusMessage] = useState<{
		type: 'success' | 'error' | 'info' | 'warning';
		message: string;
	} | null>(null);

	const { isConnected, onError } = useSocket();
	const { isCallActive, currentStreamSid, sendOutgoingAudio, onCallConnected, onIncomingAudio, onCallEnded } =
		useLiveCall();

	// Load available voices on component mount
	useEffect(() => {
		const loadVoices = async () => {
			try {
				const response = await ApiService.getVoices();
				if (response.success && response.voices) {
					setAppState((prev) => ({
						...prev,
						availableVoices: response.voices!,
					}));
					addLog('Loaded available voices', 'success');
				}
			} catch (error) {
				console.error('Error loading voices:', error);
				addLog('Failed to load voices', 'error');
			}
		};

		loadVoices();
	}, []);

	// Update connection status
	useEffect(() => {
		setAppState((prev) => ({
			...prev,
			isConnected,
			connectionStatus: { ...prev.connectionStatus, server: isConnected },
		}));
	}, [isConnected]);

	// Handle socket errors
	useEffect(() => {
		const cleanup = onError((error) => {
			addLog(`Socket error: ${error.message}`, 'error');
			showStatus('error', error.message);
		});

		return cleanup;
	}, [onError]);

	const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
		const timestamp = new Date().toLocaleTimeString();
		const newLog: LogEntry = { timestamp, message, type };

		setAppState((prev) => ({
			...prev,
			logs: [...prev.logs, newLog],
		}));
	}, []);

	const clearLogs = useCallback(() => {
		setAppState((prev) => ({ ...prev, logs: [] }));
		addLog('Log cleared', 'info');
	}, [addLog]);

	const showStatus = useCallback((type: 'success' | 'error' | 'info' | 'warning', message: string) => {
		setStatusMessage({ type, message });
		setTimeout(() => setStatusMessage(null), 5000);
	}, []);

	const updateVoiceSettings = useCallback((settings: Partial<typeof appState.voiceSettings>) => {
		setAppState((prev) => ({
			...prev,
			voiceSettings: { ...prev.voiceSettings, ...settings },
		}));
	}, []);

	const setRecording = useCallback((isRecording: boolean) => {
		setAppState((prev) => ({ ...prev, isRecording }));
	}, []);

	// Live call event handlers
	const handleCallConnected = useCallback(
		(data: any) => {
			addLog(`Call connected: ${data.streamSid}`, 'success');
			showStatus('success', 'Call connected - Live audio enabled');
		},
		[addLog, showStatus]
	);

	const handleCallEnded = useCallback(
		(data: any) => {
			addLog(`Call ended: ${data.streamSid}`, 'info');
			showStatus('info', 'Call ended');
		},
		[addLog, showStatus]
	);

	const handleSendAudio = useCallback(
		(streamSid: string, audioBase64: string) => {
			sendOutgoingAudio(streamSid, audioBase64);
		},
		[sendOutgoingAudio]
	);

	// Store incoming audio handler
	const [incomingAudioHandler, setIncomingAudioHandler] = useState<((data: IncomingCallAudioData) => void) | null>(
		null
	);

	// Set up live call event listeners
	useEffect(() => {
		onCallConnected(handleCallConnected);
		onCallEnded(handleCallEnded);
		onIncomingAudio((data) => {
			// Forward to the LiveCallAudio component if handler is set
			if (incomingAudioHandler) {
				incomingAudioHandler(data);
			}
			console.log('📞 Received incoming audio for stream:', data.streamSid);
		});
	}, [onCallConnected, onCallEnded, onIncomingAudio, handleCallConnected, handleCallEnded, incomingAudioHandler]);

	// Handle incoming audio registration from LiveCallAudio component
	const handleIncomingAudioRegistration = useCallback((handler: (data: IncomingCallAudioData) => void) => {
		setIncomingAudioHandler(() => handler);
	}, []);

	return (
		<div className='container'>
			<Header />

			{statusMessage && <StatusMessage type={statusMessage.type} message={statusMessage.message} />}

			<div className='app-grid'>
				<CallControls onLog={addLog} onStatus={showStatus} />

				<VoiceSettings
					voiceSettings={appState.voiceSettings}
					availableVoices={appState.availableVoices}
					onVoiceSettingsChange={updateVoiceSettings}
					onLog={addLog}
					onStatus={showStatus}
				/>

				<LiveCallAudio
					onSendAudio={handleSendAudio}
					isConnected={isConnected}
					isCallActive={isCallActive}
					currentStreamSid={currentStreamSid}
					onIncomingAudio={handleIncomingAudioRegistration}
				/>

				<AudioControls
					isRecording={appState.isRecording}
					onRecordingChange={setRecording}
					voiceSettings={appState.voiceSettings}
					onLog={addLog}
					onStatus={showStatus}
				/>

				<RealtimeMonitor connectionStatus={appState.connectionStatus} isRecording={appState.isRecording} />
			</div>

			<ActivityLog logs={appState.logs} onClearLogs={clearLogs} />
		</div>
	);
};

export default App;
