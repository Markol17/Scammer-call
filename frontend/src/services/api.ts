import { CallRequest, CallResponse, VoiceTestRequest, VoicesResponse } from '../types';

// Use relative URLs - proxy handles dev, same origin in production
const API_BASE = '';

export class ApiService {
	static async makeCall(request: CallRequest): Promise<CallResponse> {
		const response = await fetch(`${API_BASE}/make-call`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(request),
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		return response.json();
	}

	static async getVoices(): Promise<VoicesResponse> {
		const response = await fetch(`${API_BASE}/voices`);

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		return response.json();
	}

	static async testVoice(request: VoiceTestRequest): Promise<Blob> {
		const response = await fetch(`${API_BASE}/test-voice`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(request),
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		return response.blob();
	}

	static async getUsageStats(): Promise<any> {
		const response = await fetch(`${API_BASE}/usage`);

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		return response.json();
	}

	static async healthCheck(): Promise<any> {
		const response = await fetch(`${API_BASE}/health`);

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		return response.json();
	}
}
