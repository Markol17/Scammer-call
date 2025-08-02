import { Router } from 'express';
import { healthCheck } from '../controllers/healthController';

const router = Router();

// Health route
router.get('/health', healthCheck);

export { router as healthRoutes };
