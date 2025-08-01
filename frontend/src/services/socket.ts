import { io, Socket } from 'socket.io-client';
import {
	AudioStreamData,
	CallConnectedData,
	CallEndedData,
	IncomingCallAudioData,
	OutgoingAudioData,
	TransformedAudioData,
	VoiceSettings,
} from '../types';

class SocketService {
	private socket: Socket | null = null;
	private callbacks: Map<string, Function[]> = new Map();

	connect(): void {
		// Socket.io will automatically use the correct URL with proxy
		// Force polling transport to avoid WebSocket handshake errors
		this.socket = io({
			transports: ['polling'], // Start with polling only
			upgrade: false, // Disable automatic WebSocket upgrade
			rememberUpgrade: false, // Don't remember successful upgrades
		});

		this.socket.on('connect', () => {
			console.log('Connected to server');
			this.emit('connect');
		});

		this.socket.on('disconnect', () => {
			console.log('Disconnected from server');
			this.emit('disconnect');
		});

		this.socket.on('transformed-audio', (data: TransformedAudioData) => {
			console.log('🎵 SOCKET: Received transformed-audio event:', {
				dataSize: data.audioData ? data.audioData.byteLength : 'null',
				timestamp: data.timestamp,
				audioDataType: typeof data.audioData,
			});
			this.emit('transformed-audio', data);
		});

		// Handle call connection events
		this.socket.on('call-connected', (data: CallConnectedData) => {
			console.log('Call connected:', data);
			this.emit('call-connected', data);
		});

		// Handle incoming audio from the called person
		this.socket.on('incoming-call-audio', (data: IncomingCallAudioData) => {
			this.emit('incoming-call-audio', data);
		});

		// Handle call ended events
		this.socket.on('call-ended', (data: CallEndedData) => {
			console.log('Call ended:', data);
			this.emit('call-ended', data);
		});

		this.socket.on('error', (error: { message: string }) => {
			console.error('Socket error:', error);
			this.emit('error', error);
		});
	}

	disconnect(): void {
		if (this.socket) {
			this.socket.disconnect();
			this.socket = null;
		}
	}

	sendAudioStream(data: AudioStreamData): void {
		if (this.socket) {
			this.socket.emit('audio-stream', data);
		}
	}

	updateVoiceSettings(settings: VoiceSettings): void {
		if (this.socket) {
			this.socket.emit('voice-settings', settings);
		}
	}

	sendOutgoingAudio(data: OutgoingAudioData): void {
		if (this.socket) {
			this.socket.emit('outgoing-audio', data);
		}
	}

	on(event: string, callback: Function): void {
		if (!this.callbacks.has(event)) {
			this.callbacks.set(event, []);
		}
		this.callbacks.get(event)!.push(callback);
	}

	off(event: string, callback?: Function): void {
		if (callback) {
			const callbacks = this.callbacks.get(event);
			if (callbacks) {
				const index = callbacks.indexOf(callback);
				if (index > -1) {
					callbacks.splice(index, 1);
				}
			}
		} else {
			this.callbacks.delete(event);
		}
	}

	private emit(event: string, data?: unknown): void {
		const callbacks = this.callbacks.get(event);
		if (callbacks) {
			callbacks.forEach((callback) => callback(data));
		}
	}

	isConnected(): boolean {
		return this.socket?.connected ?? false;
	}
}

export const socketService = new SocketService();
