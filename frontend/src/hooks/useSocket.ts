import { useCallback, useEffect, useState } from 'react';
import { socketService } from '../services/socket';
import { TransformedAudioData } from '../types';

export const useSocket = () => {
	const [isConnected, setIsConnected] = useState(false);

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

	const sendAudioStream = useCallback((data: { audioData: number[]; voiceId: string }) => {
		socketService.sendAudioStream({
			...data,
			timestamp: Date.now(),
		});
	}, []);

	const updateVoiceSettings = useCallback((settings: { voiceId: string; stability: number; clarity: number }) => {
		socketService.updateVoiceSettings(settings);
	}, []);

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
	};
};
