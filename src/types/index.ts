export interface TwilioConfig {
	accountSid: string;
	authToken: string;
	phoneNumber: string;
}

export interface ElevenLabsConfig {
	apiKey: string;
	baseUrl: string;
	defaultAgentId?: string;
}

export interface VoiceSettings {
	stability: number;
	similarity_boost: number;
	style: number;
	use_speaker_boost: boolean;
}

export interface AppConfig {
	twilio: TwilioConfig;
	elevenlabs: ElevenLabsConfig;
	server: {
		port: number;
		ngrokUrl: string;
	};
	voice: {
		defaultVoiceId: string;
		availableVoices: Record<string, string>;
	};
}

export interface VoiceTransformationOptions {
	voiceId?: string;
	bufferSize?: number;
	targetLatency?: number;
	settings?: Partial<VoiceSettings>;
}

export interface AudioStreamData {
	audioData: number[];
	voiceId: string;
	timestamp: number;
	voiceSettings: VoiceSettings;
}

export interface TransformedAudioData {
	audioData: Buffer;
	timestamp: number;
}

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

export interface SessionData {
	buffer: Buffer;
	lastProcessed: number;
	settings: VoiceTransformationOptions;
}
