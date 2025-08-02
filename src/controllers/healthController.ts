import { Request, Response } from 'express';
import config from '../config';
import { getCurrentNgrokUrl } from '../utils/ngrok';

/**
 * Health check endpoint
 */
export function healthCheck(req: Request, res: Response): void {
	const currentNgrokUrl = getCurrentNgrokUrl();

	res.json({
		status: 'OK',
		timestamp: new Date().toISOString(),
		config: {
			twilioConfigured: config.twilio.accountSid !== 'your_twilio_account_sid_here',
			elevenlabsConfigured: config.elevenlabs.apiKey !== 'your_elevenlabs_api_key_here',
			ngrokConfigured: currentNgrokUrl !== 'https://your-ngrok-url.ngrok.io',
		},
	});
}
