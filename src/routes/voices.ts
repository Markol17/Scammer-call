import { Router } from 'express';
import { getUsage, getVoices, testVoice } from '../controllers/voiceController';

const router = Router();

// Voice routes
router.get('/voices', getVoices);
router.post('/test-voice', testVoice);
router.get('/usage', getUsage);

export { router as voiceRoutes };
