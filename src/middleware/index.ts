import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import path from 'path';

/**
 * Apply common middleware to the Express app
 */
export function applyMiddleware(app: Express): void {
	// CORS
	app.use(cors());

	// Body parsing
	app.use(express.json());
	app.use(express.urlencoded({ extended: true }));

	// Static file serving for production
	if (process.env.NODE_ENV === 'production') {
		app.use(express.static(path.join(__dirname, '../../public')));
	} else {
		console.log('Development mode: React app served by Vite on http://localhost:5173');
	}
}

/**
 * Error handling middleware
 */
export function errorHandler(error: Error, req: Request, res: Response, next: NextFunction): void {
	console.error('❌ Unhandled error:', error);
	res.status(500).json({ error: 'Internal server error' });
}
