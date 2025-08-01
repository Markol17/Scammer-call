import { useCallback, useEffect, useState } from 'react';
import { socketService } from '../services/socket';
import { CallConnectedData, CallEndedData, IncomingCallAudioData } from '../types';

interface UseLiveCallReturn {
	isCallActive: boolean;
	currentStreamSid: string | null;
	sendOutgoingAudio: (streamSid: string, audioBase64: string) => void;
	onCallConnected: (callback: (data: CallConnectedData) => void) => void;
	onIncomingAudio: (callback: (data: IncomingCallAudioData) => void) => void;
	onCallEnded: (callback: (data: CallEndedData) => void) => void;
}

export function useLiveCall(): UseLiveCallReturn {
	const [isCallActive, setIsCallActive] = useState<boolean>(false);
	const [currentStreamSid, setCurrentStreamSid] = useState<string | null>(null);

	// Send outgoing audio (user's voice) to server for transformation
	const sendOutgoingAudio = useCallback((streamSid: string, audioBase64: string) => {
		socketService.sendOutgoingAudio({ streamSid, audioBase64 });
	}, []);

	// Handle call connected event
	const onCallConnected = useCallback((callback: (data: CallConnectedData) => void) => {
		socketService.on('call-connected', (data: CallConnectedData) => {
			setIsCallActive(true);
			setCurrentStreamSid(data.streamSid);
			callback(data);
		});
	}, []);

	// Handle incoming audio from called person
	const onIncomingAudio = useCallback((callback: (data: IncomingCallAudioData) => void) => {
		socketService.on('incoming-call-audio', callback);
	}, []);

	// Handle call ended event
	const onCallEnded = useCallback((callback: (data: CallEndedData) => void) => {
		socketService.on('call-ended', (data: CallEndedData) => {
			setIsCallActive(false);
			setCurrentStreamSid(null);
			callback(data);
		});
	}, []);

	// Connect to socket service
	useEffect(() => {
		if (!socketService.isConnected()) {
			socketService.connect();
		}

		return () => {
			// Cleanup is handled by the main app
		};
	}, []);

	return {
		isCallActive,
		currentStreamSid,
		sendOutgoingAudio,
		onCallConnected,
		onIncomingAudio,
		onCallEnded,
	};
}

export default useLiveCall;
