import { Request, Response } from 'express';
import twilio from 'twilio';
import config from '../config';
import { CallRequest, CallResponse } from '../types';
import { getCurrentNgrokUrl } from '../utils/ngrok';

// Twilio client
const twilioClient = twilio(config.twilio.accountSid, config.twilio.authToken);

/**
 * Initiate a call
 */
export async function makeCall(
	req: Request<{}, CallResponse, CallRequest>,
	res: Response<CallResponse>
): Promise<void> {
	try {
		const { toNumber, fromNumber } = req.body;
		const currentNgrokUrl = getCurrentNgrokUrl();

		console.log(`Making call from ${fromNumber || config.twilio.phoneNumber} to ${toNumber}`);

		const call = await twilioClient.calls.create({
			url: `${currentNgrokUrl}/voice-response`,
			to: toNumber,
			from: fromNumber || config.twilio.phoneNumber,
		});

		res.json({
			success: true,
			callSid: call.sid,
			status: call.status,
		});
	} catch (error) {
		console.error('Error making call:', error);
		res.status(500).json({
			success: false,
			error: (error as Error).message,
		});
	}
}

/**
 * Twilio voice response endpoint - generates TwiML for incoming calls
 */
export function voiceResponse(req: Request, res: Response): void {
	console.log('📞 Twilio voice response called');
	console.log('📡 Request headers:', req.headers);

	const response = new twilio.twiml.VoiceResponse();
	const currentNgrokUrl = getCurrentNgrokUrl();

	// Start a stream for real-time audio processing
	const start = response.start();
	start.stream({
		url: `${currentNgrokUrl.replace('https://', 'wss://')}/media-stream`,
		track: 'both_tracks',
	});

	// Keep the call alive and provide user feedback
	response.say('Hello! Your call is connected to the voice transformer. You can now speak.');
	response.pause({ length: 30 });

	console.log('📄 TwiML Response:', response.toString());

	res.type('text/xml');
	res.send(response.toString());
}
