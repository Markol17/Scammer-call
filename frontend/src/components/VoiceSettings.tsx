import React, { useState } from 'react';
import { ApiService } from '../services/api';
import { LogEntry, Voice, VoiceSettings } from '../types';

interface VoiceSettingsProps {
	voiceSettings: VoiceSettings;
	availableVoices: Voice[];
	onVoiceSettingsChange: (settings: Partial<VoiceSettings>) => void;
	onLog: (message: string, type?: LogEntry['type']) => void;
	onStatus: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
}

export const VoiceSettingsComponent: React.FC<VoiceSettingsProps> = ({
	voiceSettings,
	availableVoices,
	onVoiceSettingsChange,
	onLog,
	onStatus,
}) => {
	const [isTestingVoice, setIsTestingVoice] = useState(false);

	const handleVoiceChange = (voiceId: string) => {
		onVoiceSettingsChange({ voiceId });
		onLog(`Voice changed to: ${getVoiceName(voiceId)}`, 'info');
	};

	const handleStabilityChange = (stability: number) => {
		onVoiceSettingsChange({ stability });
	};

	const handleClarityChange = (clarity: number) => {
		onVoiceSettingsChange({ clarity });
	};

	const getVoiceName = (voiceId: string): string => {
		const voice = availableVoices.find((v) => v.voice_id === voiceId);
		return voice?.name || 'Unknown Voice';
	};

	const handleTestVoice = async () => {
		setIsTestingVoice(true);

		try {
			onLog(`Testing voice: ${voiceSettings.voiceId}`, 'info');

			const audioBlob = await ApiService.testVoice({
				voiceId: voiceSettings.voiceId,
				text: 'Hello, this is a test of the selected voice. How does it sound?',
			});

			const audioUrl = URL.createObjectURL(audioBlob);
			const audio = new Audio(audioUrl);

			await audio.play();
			onStatus('success', 'Voice test played successfully');
			onLog('Voice test audio played', 'success');

			// Clean up the object URL after playing
			audio.addEventListener('ended', () => {
				URL.revokeObjectURL(audioUrl);
			});
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			onStatus('error', `Voice test failed: ${errorMessage}`);
			onLog(`Voice test failed: ${errorMessage}`, 'error');
		} finally {
			setIsTestingVoice(false);
		}
	};

	return (
		<div className='card'>
			<h2>🎤 Voice Settings</h2>

			<div className='form-group'>
				<label htmlFor='voiceSelect'>AI Voice:</label>
				<select
					id='voiceSelect'
					className='form-select'
					value={voiceSettings.voiceId}
					onChange={(e) => handleVoiceChange(e.target.value)}>
					{availableVoices.map((voice) => (
						<option key={voice.voice_id} value={voice.voice_id}>
							{voice.name}
						</option>
					))}
				</select>
			</div>

			<div className='form-group'>
				<label htmlFor='voiceStability'>Voice Stability:</label>
				<div className='range-container'>
					<input
						type='range'
						id='voiceStability'
						className='form-range'
						min='0'
						max='1'
						step='0.1'
						value={voiceSettings.stability}
						onChange={(e) => handleStabilityChange(parseFloat(e.target.value))}
					/>
					<span className='range-value'>{voiceSettings.stability.toFixed(1)}</span>
				</div>
			</div>

			<div className='form-group'>
				<label htmlFor='voiceClarity'>Voice Clarity:</label>
				<div className='range-container'>
					<input
						type='range'
						id='voiceClarity'
						className='form-range'
						min='0'
						max='1'
						step='0.1'
						value={voiceSettings.clarity}
						onChange={(e) => handleClarityChange(parseFloat(e.target.value))}
					/>
					<span className='range-value'>{voiceSettings.clarity.toFixed(1)}</span>
				</div>
			</div>

			<button className='btn btn-secondary' onClick={handleTestVoice} disabled={isTestingVoice}>
				{isTestingVoice ? (
					<>
						<span className='spinner'></span>
						Testing...
					</>
				) : (
					<>🎵 Test Voice</>
				)}
			</button>
		</div>
	);
};

export { VoiceSettingsComponent as VoiceSettings };
