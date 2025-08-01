import React, { useEffect, useRef } from 'react';
import { useAudio } from '../hooks/useAudio';
import { ConnectionStatus } from '../types';

interface RealtimeMonitorProps {
	connectionStatus: ConnectionStatus;
	isRecording: boolean;
}

export const RealtimeMonitor: React.FC<RealtimeMonitorProps> = ({ connectionStatus, isRecording }) => {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const animationRef = useRef<number>();
	const { getFrequencyData } = useAudio();

	// Audio visualization
	useEffect(() => {
		if (!isRecording || !canvasRef.current) {
			if (animationRef.current) {
				cancelAnimationFrame(animationRef.current);
			}
			return;
		}

		const canvas = canvasRef.current;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		// Set canvas size
		canvas.width = canvas.offsetWidth;
		canvas.height = canvas.offsetHeight;

		const draw = () => {
			if (!isRecording) return;

			const frequencyData = getFrequencyData();
			if (!frequencyData) {
				animationRef.current = requestAnimationFrame(draw);
				return;
			}

			// Clear canvas
			ctx.fillStyle = '#f7fafc';
			ctx.fillRect(0, 0, canvas.width, canvas.height);

			// Draw frequency bars
			const barWidth = (canvas.width / frequencyData.length) * 2.5;
			let x = 0;

			for (let i = 0; i < frequencyData.length; i++) {
				const barHeight = (frequencyData[i] / 255) * canvas.height;

				const r = barHeight + 25 * (i / frequencyData.length);
				const g = 250 * (i / frequencyData.length);
				const b = 50;

				ctx.fillStyle = `rgb(${r},${g},${b})`;
				ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

				x += barWidth + 1;
			}

			animationRef.current = requestAnimationFrame(draw);
		};

		draw();

		return () => {
			if (animationRef.current) {
				cancelAnimationFrame(animationRef.current);
			}
		};
	}, [isRecording, getFrequencyData]);

	return (
		<div className='card'>
			<h2>📊 Real-time Monitor</h2>

			<div className='audio-visualization'>
				<canvas ref={canvasRef} className='audio-canvas' width='300' height='100' />
			</div>

			<div className='connection-status'>
				<div className='status-indicator'>
					<span className={`status-dot ${connectionStatus.server ? 'connected' : ''}`} />
					<span>Server: {connectionStatus.server ? 'Connected' : 'Disconnected'}</span>
				</div>

				<div className='status-indicator'>
					<span className={`status-dot ${connectionStatus.twilio ? 'connected' : ''}`} />
					<span>Twilio: {connectionStatus.twilio ? 'Connected' : 'Ready'}</span>
				</div>
			</div>
		</div>
	);
};
