import React, { useState } from 'react';
import { ApiService } from '../services/api';
import { CallRequest, LogEntry } from '../types';

interface CallControlsProps {
	onLog: (message: string, type?: LogEntry['type']) => void;
	onStatus: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
}

export const CallControls: React.FC<CallControlsProps> = ({ onLog, onStatus }) => {
	const [formData, setFormData] = useState<CallRequest>({
		toNumber: '',
		fromNumber: '',
	});
	const [isLoading, setIsLoading] = useState(false);

	const handleInputChange = (field: keyof CallRequest, value: string) => {
		setFormData((prev) => ({ ...prev, [field]: value }));
	};

	const handleMakeCall = async () => {
		if (!formData.toNumber.trim()) {
			onStatus('error', 'Please enter a phone number to call');
			return;
		}

		setIsLoading(true);

		try {
			const response = await ApiService.makeCall({
				toNumber: formData.toNumber.trim(),
				fromNumber: formData.fromNumber?.trim() || undefined,
			});

			if (response.success) {
				onStatus('success', `Call initiated successfully! Call SID: ${response.callSid}`);
				onLog(`Call made to ${formData.toNumber} (SID: ${response.callSid})`, 'success');
			} else {
				onStatus('error', `Call failed: ${response.error}`);
				onLog(`Call failed: ${response.error}`, 'error');
			}
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			onStatus('error', `Network error: ${errorMessage}`);
			onLog(`Network error: ${errorMessage}`, 'error');
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className='card'>
			<h2>📞 Call Controls</h2>

			<div className='form-group'>
				<label htmlFor='toNumber'>Phone Number to Call:</label>
				<input
					type='tel'
					id='toNumber'
					className='form-input'
					placeholder='+1234567890'
					value={formData.toNumber}
					onChange={(e) => handleInputChange('toNumber', e.target.value)}
					required
				/>
			</div>

			<div className='form-group'>
				<label htmlFor='fromNumber'>From Number (Optional):</label>
				<input
					type='tel'
					id='fromNumber'
					className='form-input'
					placeholder='Use default Twilio number'
					value={formData.fromNumber}
					onChange={(e) => handleInputChange('fromNumber', e.target.value)}
				/>
			</div>

			<button className={`btn btn-primary ${isLoading ? 'pulsing' : ''}`} onClick={handleMakeCall} disabled={isLoading}>
				{isLoading ? (
					<>
						<span className='spinner'></span>
						Calling...
					</>
				) : (
					<>📞 Make Call</>
				)}
			</button>
		</div>
	);
};
