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
					sampleRate: 16000, // Match server expectation
				},
			});

			setAudioStream(stream);

			// Set up audio context for raw PCM capture
			const context = new (window.AudioContext || (window as any).webkitAudioContext)();
			const analyserNode = context.createAnalyser();
			const source = context.createMediaStreamSource(stream);

			// Create a ScriptProcessorNode to capture raw PCM audio
			const scriptProcessor = context.createScriptProcessor(4096, 1, 1);

			source.connect(analyserNode);
			source.connect(scriptProcessor);
			scriptProcessor.connect(context.destination);

			analyserNode.fftSize = 256;

			setAudioContext(context);
			setAnalyser(analyserNode);

			// Capture raw PCM audio data
			scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
				if (onAudioData) {
					const inputBuffer = audioProcessingEvent.inputBuffer;
					const inputData = inputBuffer.getChannelData(0); // Get mono channel

					// Convert Float32Array to Int16Array (PCM 16-bit)
					const pcmData = new Int16Array(inputData.length);
					for (let i = 0; i < inputData.length; i++) {
						// Convert float [-1, 1] to int16 [-32768, 32767]
						pcmData[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32767));
					}

					// Convert to regular number array for transmission
					onAudioData(Array.from(new Uint8Array(pcmData.buffer)));
				}
			};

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
