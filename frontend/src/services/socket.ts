import {
	AudioStreamData,
	CallConnectedData,
	CallEndedData,
	IncomingCallAudioData,
	OutgoingAudioData,
	TransformedAudioData,
} from '../types';

class SocketService {
	private socket: WebSocket | null = null;
	private callbacks: Map<string, Function[]> = new Map();
	private reconnectAttempts = 0;
	private maxReconnectAttempts = 5;
	private reconnectDelay = 1000;
	private isConnecting = false;

	connect(): void {
		if (this.isConnecting || (this.socket && this.socket.readyState === WebSocket.CONNECTING)) {
			return;
		}

		this.isConnecting = true;

		// Use raw WebSocket for direct, lightweight communication
		const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;

		console.log('🔗 Connecting to WebSocket:', wsUrl);
		this.socket = new WebSocket(wsUrl);

		this.socket.onopen = () => {
			console.log('🚀 Raw WebSocket connected - optimal for real-time audio');
			this.isConnecting = false;
			this.reconnectAttempts = 0;
			this.triggerCallbacks('connect', null);
		};

		this.socket.onmessage = (event) => {
			try {
				const { type, data } = JSON.parse(event.data);
				console.log('📡 WebSocket message received:', type);
				this.triggerCallbacks(type, data);
			} catch (error) {
				console.error('❌ Failed to parse WebSocket message:', error);
			}
		};

		this.socket.onclose = (event) => {
			console.log('📴 WebSocket disconnected, code:', event.code, 'reason:', event.reason);
			this.isConnecting = false;
			this.socket = null;
			this.triggerCallbacks('disconnect', { code: event.code, reason: event.reason });

			// Auto-reconnect logic
			if (this.reconnectAttempts < this.maxReconnectAttempts) {
				this.reconnectAttempts++;
				console.log(
					`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${this.reconnectDelay}ms...`
				);
				setTimeout(() => {
					this.connect();
				}, this.reconnectDelay);
				this.reconnectDelay = Math.min(this.reconnectDelay * 2, 10000); // Exponential backoff, max 10s
			} else {
				console.error('❌ Max reconnection attempts reached');
				this.triggerCallbacks('connect_error', { message: 'Max reconnection attempts reached' });
			}
		};

		this.socket.onerror = (error) => {
			console.error('❌ WebSocket error:', error);
			this.isConnecting = false;
			this.triggerCallbacks('connect_error', error);
		};
	}

	disconnect(): void {
		if (this.socket) {
			this.socket.close();
			this.socket = null;
		}
		this.callbacks.clear();
		this.reconnectAttempts = 0;
	}

	// Send structured message via WebSocket
	private send(type: string, data: any): void {
		if (this.socket && this.socket.readyState === WebSocket.OPEN) {
			const message = JSON.stringify({ type, data });
			this.socket.send(message);
		} else {
			console.warn('⚠️ WebSocket not connected, cannot send message:', type);
		}
	}

	// Send audio stream to server
	sendAudioStream(data: AudioStreamData): void {
		this.send('audio-stream', data);
	}

	// Send outgoing audio (user's voice for transformation)
	sendOutgoingAudio(data: OutgoingAudioData): void {
		this.send('outgoing-audio', data);
	}

	// Event listener management
	on(event: string, callback: Function): void {
		if (!this.callbacks.has(event)) {
			this.callbacks.set(event, []);
		}
		this.callbacks.get(event)!.push(callback);
	}

	off(event: string, callback?: Function): void {
		if (!callback) {
			this.callbacks.delete(event);
			return;
		}

		const callbacks = this.callbacks.get(event);
		if (callbacks) {
			const index = callbacks.indexOf(callback);
			if (index > -1) {
				callbacks.splice(index, 1);
			}
		}
	}

	private triggerCallbacks(event: string, data: any): void {
		const callbacks = this.callbacks.get(event);
		if (callbacks) {
			callbacks.forEach((callback) => {
				try {
					callback(data);
				} catch (error) {
					console.error(`❌ Error in ${event} callback:`, error);
				}
			});
		}
	}

	// Convenience methods for common events
	onTransformedAudio(callback: (data: TransformedAudioData) => void): void {
		this.on('transformed-audio', callback);
	}

	onCallConnected(callback: (data: CallConnectedData) => void): void {
		this.on('call-connected', callback);
	}

	onIncomingCallAudio(callback: (data: IncomingCallAudioData) => void): void {
		this.on('incoming-call-audio', callback);
	}

	onCallEnded(callback: (data: CallEndedData) => void): void {
		this.on('call-ended', callback);
	}

	onConnect(callback: () => void): void {
		this.on('connect', callback);
	}

	onDisconnect(callback: (data: any) => void): void {
		this.on('disconnect', callback);
	}

	onError(callback: (error: any) => void): void {
		this.on('connect_error', callback);
		this.on('error', callback);
	}

	isConnected(): boolean {
		return this.socket !== null && this.socket.readyState === WebSocket.OPEN;
	}
}

// Export a singleton instance
export const socketService = new SocketService();
export default socketService;
