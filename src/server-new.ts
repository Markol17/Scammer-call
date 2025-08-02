import express from 'express';
import http from 'http';
import config from './config';
import { applyMiddleware, errorHandler } from './middleware';
import { applyRoutes } from './routes';
import { getNgrokUrl } from './utils/ngrok';
import { setupWebSocket } from './websocket';

// Create Express app and HTTP server
const app = express();
const server = http.createServer(app);

// Apply middleware
applyMiddleware(app);

// Apply routes
applyRoutes(app);

// Set up WebSocket handling
const wss = setupWebSocket(server);

// Apply error handling middleware (must be last)
app.use(errorHandler);

// Start server
const PORT = config.server.port;
server.listen(PORT, async () => {
	console.log(`🚀 Server running on port ${PORT}`);
	console.log(`📡 Unified WebSocket server running - supports web app (/ws) and Twilio Media Streams (/media-stream)`);

	const ngrokUrl = await getNgrokUrl();
	console.log(`🔗 Ngrok URL: ${ngrokUrl}`);
	console.log(`🪝 Twilio webhook URL: ${ngrokUrl}/voice-response`);
});

export { app, server, wss };
