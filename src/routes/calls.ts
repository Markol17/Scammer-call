import { Router } from 'express';
import { makeCall, voiceResponse } from '../controllers/callController';

const router = Router();

// Call routes
router.post('/make-call', makeCall);
router.post('/voice-response', voiceResponse);

export { router as callRoutes };
