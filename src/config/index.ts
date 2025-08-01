import dotenv from 'dotenv';
import { AppConfig } from '../types';

// Load environment variables
dotenv.config();

// Required environment variables for the application to function
// Note: NGROK_URL is no longer required - it's auto-detected from running ngrok instance
const requiredEnvVars = [
	'TWILIO_ACCOUNT_SID',
	'TWILIO_AUTH_TOKEN',
	'TWILIO_PHONE_NUMBER',
	'ELEVENLABS_API_KEY',
] as const;

function validateEnvironment(): void {
	const missingVars = requiredEnvVars.filter((varName) => {
		const value = process.env[varName];
		return !value || value.includes('your_') || value === '+1234567890';
	});

	if (missingVars.length > 0) {
		console.warn(`⚠️  Warning: The following environment variables need to be configured:`);
		missingVars.forEach((varName) => {
			console.warn(`   - ${varName}`);
		});
		console.warn(`\nPlease create a .env file in the project root and configure your actual API keys.`);
	}
}

function createConfig(): AppConfig {
	validateEnvironment();

	const config: AppConfig = {
		twilio: {
			accountSid: process.env.TWILIO_ACCOUNT_SID || 'your_twilio_account_sid_here',
			authToken: process.env.TWILIO_AUTH_TOKEN || 'your_twilio_auth_token_here',
			phoneNumber: process.env.TWILIO_PHONE_NUMBER || '+1234567890',
		},
		elevenlabs: {
			apiKey: process.env.ELEVENLABS_API_KEY || 'your_elevenlabs_api_key_here',
			baseUrl: 'https://api.elevenlabs.io/v1',
			defaultAgentId: process.env.ELEVENLABS_AGENT_ID, // Optional: for WebSocket conversational AI
		},
		server: {
			port: parseInt(process.env.PORT || '3000', 10),
			ngrokUrl: process.env.NGROK_URL || 'https://your-ngrok-url.ngrok.io',
		},
		voice: {
			defaultVoiceId: process.env.DEFAULT_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL', // Sarah - professional young female
			availableVoices: {
				aria: '9BWtsMINqrJLrRacOk9x', // Aria - husky middle-aged female
				sarah: 'EXAVITQu4vr4xnSDxMaL', // Sarah - professional young female
				laura: 'FGY2WhTYpPnrIDTdsKH5', // Laura - sassy young female
				charlie: 'IKne3meq5aSn9XLyUdCD', // Charlie - energetic young Australian male
				george: 'JBFqnCBsd6RMkjVDRZzb', // George - mature British male
				callum: 'N2lVS1w4EtoT3dr4eOWO', // Callum - gravelly middle-aged male
				river: 'SAz9YHcvj6GT2YYXdXww', // River - calm neutral voice
				liam: 'TX3LPaxmHKxFdv7VOQHJ', // Liam - confident young American male
				charlotte: 'XB0fDUnXU5powFXDhCwa', // Charlotte - sensual young Swedish female
			},
		},
	};

	return config;
}

export const config = createConfig();
export default config;
