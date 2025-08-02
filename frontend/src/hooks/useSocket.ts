import { useCallback, useEffect, useState } from 'react';
import { socketService } from '../services/socket';
import { TransformedAudioData, VoiceSettings } from '../types';

const VOICE_SETTINGS_KEY = 'scammer-call-voice-settings';

// Default voice settings
const defaultVoiceSettings: VoiceSettings = {
	voiceId: '21m00Tcm4TlvDq8ikWAM',
	stability: 0.75,
	clarity: 0.75,
};

// Helper functions for localStorage
const saveVoiceSettings = (settings: VoiceSettings) => {
	try {
		localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(settings));
	} catch (error) {
		console.error('Failed to save voice settings to localStorage:', error);
	}
};

const loadVoiceSettings = (): VoiceSettings => {
	try {
		const saved = localStorage.getItem(VOICE_SETTINGS_KEY);
		if (saved) {
			const parsed = JSON.parse(saved);
			// Ensure all required fields are present
			return { ...defaultVoiceSettings, ...parsed };
		}
	} catch (error) {
		console.error('Failed to load voice settings from localStorage:', error);
	}
	return defaultVoiceSettings;
};

export const useSocket = () => {
	const [isConnected, setIsConnected] = useState(false);
	const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(loadVoiceSettings);

	useEffect(() => {
		const handleConnect = () => setIsConnected(true);
		const handleDisconnect = () => setIsConnected(false);

		socketService.on('connect', handleConnect);
		socketService.on('disconnect', handleDisconnect);

		socketService.connect();

		return () => {
			socketService.off('connect', handleConnect);
			socketService.off('disconnect', handleDisconnect);
			socketService.disconnect();
		};
	}, []);

	const sendAudioStream = useCallback(
		(data: { audioData: number[]; voiceId: string }) => {
			socketService.sendAudioStream({
				...data,
				timestamp: Date.now(),
				voiceSettings,
			});
		},
		[voiceSettings]
	);

	const updateVoiceSettings = useCallback(
		(settings: Partial<VoiceSettings>) => {
			const newSettings = { ...voiceSettings, ...settings };
			setVoiceSettings(newSettings);
			saveVoiceSettings(newSettings);
		},
		[voiceSettings]
	);

	const onTransformedAudio = useCallback((callback: (data: TransformedAudioData) => void) => {
		socketService.on('transformed-audio', callback);
		return () => socketService.off('transformed-audio', callback);
	}, []);

	const onError = useCallback((callback: (error: { message: string }) => void) => {
		socketService.on('error', callback);
		return () => socketService.off('error', callback);
	}, []);

	return {
		isConnected,
		sendAudioStream,
		updateVoiceSettings,
		onTransformedAudio,
		onError,
		voiceSettings,
	};
};
