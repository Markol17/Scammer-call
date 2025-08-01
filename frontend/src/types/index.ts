export interface CallRequest {
	toNumber: string;
	fromNumber?: string;
}

export interface CallResponse {
	success: boolean;
	callSid?: string;
	status?: string;
	error?: string;
}

export interface VoiceTestRequest {
	voiceId: string;
	text?: string;
}

export interface Voice {
	voice_id: string;
	name: string;
	category: string;
}

export interface VoicesResponse {
	success: boolean;
	voices?: Voice[];
	error?: string;
}

export interface VoiceSettings {
	voiceId: string;
	stability: number;
	clarity: number;
}

export interface AudioStreamData {
	audioData: number[];
	voiceId: string;
	timestamp: number;
}

export interface TransformedAudioData {
	audioData: ArrayBuffer;
	timestamp: number;
}

export interface CallConnectedData {
	streamSid: string;
	callDetails: any;
}

export interface IncomingCallAudioData {
	streamSid: string;
	audioBase64: string;
}

export interface CallEndedData {
	streamSid: string;
	error?: string;
}

export interface OutgoingAudioData {
	streamSid: string;
	audioBase64: string;
}

export interface ConnectionStatus {
	server: boolean;
	twilio: boolean;
}

export interface LogEntry {
	timestamp: string;
	message: string;
	type: 'info' | 'success' | 'error' | 'warning';
}

export interface AppState {
	isRecording: boolean;
	isConnected: boolean;
	connectionStatus: ConnectionStatus;
	voiceSettings: VoiceSettings;
	logs: LogEntry[];
	availableVoices: Voice[];
}
