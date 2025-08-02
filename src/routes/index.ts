import { Express, Request, Response } from 'express';
import path from 'path';
import { callRoutes } from './calls';
import { healthRoutes } from './health';
import { voiceRoutes } from './voices';

/**
 * Apply all routes to the Express app
 */
export function applyRoutes(app: Express): void {
	// Root route
	app.get('/', (req: Request, res: Response) => {
		if (process.env.NODE_ENV === 'production') {
			res.sendFile(path.join(__dirname, '../../public', 'index.html'));
		} else {
			// In development, redirect to Vite dev server
			res.redirect('http://localhost:5173');
		}
	});

	// API routes
	app.use(callRoutes);
	app.use(voiceRoutes);
	app.use(healthRoutes);
}
