import { Request, Response } from 'express';
import config from '../config';
import { EnhancedVoiceTransformService } from '../services/voice-service';
import { VoiceTestRequest, VoicesResponse } from '../types';

// Voice service instance
const voiceService = new EnhancedVoiceTransformService(config);

/**
 * Get available voices
 */
export async function getVoices(req: Request, res: Response<VoicesResponse>): Promise<void> {
	try {
		const voices = await voiceService.getAvailableVoices();
		res.json({ success: true, voices });
	} catch (error) {
		console.error('Error fetching voices:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
}

/**
 * Test voice endpoint
 */
export async function testVoice(req: Request<{}, Buffer, VoiceTestRequest>, res: Response): Promise<void> {
	try {
		const { voiceId, text } = req.body;
		const audioBuffer = await voiceService.testVoice(voiceId, text);

		res.set({
			'Content-Type': 'audio/mpeg',
			'Content-Length': audioBuffer.length.toString(),
		});
		res.send(audioBuffer);
	} catch (error) {
		console.error('Error testing voice:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
}

/**
 * Get usage statistics
 */
export async function getUsage(req: Request, res: Response): Promise<void> {
	try {
		const stats = await voiceService.getUsageStats();
		res.json({ success: true, stats });
	} catch (error) {
		console.error('Error fetching usage stats:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
}

/**
 * Get the voice service instance for use in other modules
 */
export function getVoiceService(): EnhancedVoiceTransformService {
	return voiceService;
}
