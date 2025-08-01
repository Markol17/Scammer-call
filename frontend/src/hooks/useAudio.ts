import { useCallback, useRef, useState } from 'react';

export const useAudio = () => {
	const [isRecording, setIsRecording] = useState(false);
	const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
	const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
	const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
	const mediaRecorderRef = useRef<MediaRecorder | null>(null);

	const startRecording = useCallback(async (onAudioData?: (audioData: number[]) => void) => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					echoCancellation: true,
					noiseSuppression: true,
					sampleRate: 44100,
				},
			});

			setAudioStream(stream);

			// Set up audio context for visualization
			const context = new (window.AudioContext || (window as any).webkitAudioContext)();
			const analyserNode = context.createAnalyser();
			const source = context.createMediaStreamSource(stream);
			source.connect(analyserNode);
			analyserNode.fftSize = 256;

			setAudioContext(context);
			setAnalyser(analyserNode);

			// Set up media recorder for audio data
			const mediaRecorder = new MediaRecorder(stream, {
				mimeType: 'audio/webm;codecs=opus',
			});

			mediaRecorder.ondataavailable = (event) => {
				if (event.data.size > 0 && onAudioData) {
					const reader = new FileReader();
					reader.onload = () => {
						const arrayBuffer = reader.result as ArrayBuffer;
						const uint8Array = new Uint8Array(arrayBuffer);
						onAudioData(Array.from(uint8Array));
					};
					reader.readAsArrayBuffer(event.data);
				}
			};

			mediaRecorder.start(100); // Collect data every 100ms
			mediaRecorderRef.current = mediaRecorder;
			setIsRecording(true);

			return { stream, context, analyser: analyserNode };
		} catch (error) {
			console.error('Error starting recording:', error);
			throw error;
		}
	}, []);

	const stopRecording = useCallback(() => {
		if (mediaRecorderRef.current && isRecording) {
			mediaRecorderRef.current.stop();
			setIsRecording(false);
		}

		if (audioStream) {
			audioStream.getTracks().forEach((track) => track.stop());
			setAudioStream(null);
		}

		if (audioContext) {
			audioContext.close();
			setAudioContext(null);
		}

		setAnalyser(null);
	}, [isRecording, audioStream, audioContext]);

	const getFrequencyData = useCallback((): Uint8Array | null => {
		if (!analyser) return null;

		const bufferLength = analyser.frequencyBinCount;
		const dataArray = new Uint8Array(bufferLength);
		analyser.getByteFrequencyData(dataArray);
		return dataArray;
	}, [analyser]);

	return {
		isRecording,
		startRecording,
		stopRecording,
		getFrequencyData,
		audioContext,
		analyser,
	};
};
