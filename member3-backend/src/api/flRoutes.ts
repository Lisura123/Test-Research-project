import { Request, Response, Router } from 'express';
import { queryGlobalRoundHistory } from '../database/repository';
import { runFederatedRound, FederatedRoundResult } from '../../federated-learning/roundPipeline';
import { triggerRoundNow } from '../../federated-learning/roundTrigger';
import { getBufferedUpdatesForRound } from '../mqtt/flUpdateSubscriber';

const router = Router();
const resultCache = new Map<number, FederatedRoundResult>();

/**
 * GET /api/fl/rounds/history
 * Returns historical FL global model rounds from InfluxDB for Member 4's dashboard loss/accuracy charts.
 */
router.get('/rounds/history', async (req: Request, res: Response) => {
  try {
    const limitParam = req.query.limit ? parseInt(String(req.query.limit), 10) : 50;
    const limit = isNaN(limitParam) || limitParam <= 0 ? 50 : limitParam;

    const history = await queryGlobalRoundHistory(limit);
    return res.json(history);
  } catch (error: any) {
    console.error('[API flRoutes] Error querying global round history:', error);
    return res.status(500).json({
      error: `Failed to query global round history: ${error.message || String(error)}`,
    });
  }
});

/**
 * GET /api/fl/rounds/:roundId/result
 * Runs or retrieves cached result of runFederatedRound(roundId) and returns the three-part JSON object:
 * { updated_model, participation_log, warnings }
 */
router.get('/rounds/:roundId/result', async (req: Request, res: Response) => {
  try {
    const paramVal = Array.isArray(req.params.roundId) ? req.params.roundId[0] : req.params.roundId;
    const roundId = parseInt(String(paramVal), 10);
    if (isNaN(roundId) || roundId <= 0) {
      return res.status(400).json({ error: 'Invalid or missing roundId parameter' });
    }

    if (resultCache.has(roundId)) {
      return res.json(resultCache.get(roundId));
    }

    const result = await runFederatedRound(roundId);
    resultCache.set(roundId, result);

    return res.json(result);
  } catch (error: any) {
    console.error(`[API flRoutes] Error running federated round ${req.params.roundId}:`, error);
    return res.status(500).json({
      error: `Failed to retrieve FL round result: ${error.message || String(error)}`,
    });
  }
});

/**
 * GET /api/fl/rounds/:roundId/buffered
 * Returns in-memory buffered updates and weight deltas that arrived so far via MQTT for an in-progress round.
 */
router.get('/rounds/:roundId/buffered', (req: Request, res: Response) => {
  try {
    const paramVal = Array.isArray(req.params.roundId) ? req.params.roundId[0] : req.params.roundId;
    const roundId = parseInt(String(paramVal), 10);
    if (isNaN(roundId) || roundId <= 0) {
      return res.status(400).json({ error: 'Invalid or missing roundId parameter' });
    }

    const buffered = getBufferedUpdatesForRound(roundId);
    return res.json(buffered);
  } catch (error: any) {
    console.error(`[API flRoutes] Error retrieving buffered updates for round ${req.params.roundId}:`, error);
    return res.status(500).json({
      error: `Failed to retrieve buffered round updates: ${error.message || String(error)}`,
    });
  }
});

/**
 * POST /api/fl/rounds/:roundId/run
 * Manually triggers an FL round execution immediately for testing/demo purposes, bypassing timer wait.
 */
router.post('/rounds/:roundId/run', async (req: Request, res: Response) => {
  try {
    const paramVal = Array.isArray(req.params.roundId) ? req.params.roundId[0] : req.params.roundId;
    const roundId = parseInt(String(paramVal), 10);
    if (isNaN(roundId) || roundId <= 0) {
      return res.status(400).json({ error: 'Invalid or missing roundId parameter' });
    }

    const options = req.body || {};
    const result = await triggerRoundNow(roundId, options);

    resultCache.set(roundId, result);

    return res.json(result);
  } catch (error: any) {
    console.error(`[API flRoutes] Error executing manual trigger for round ${req.params.roundId}:`, error);
    return res.status(500).json({
      error: `Failed to execute manual FL round trigger: ${error.message || String(error)}`,
    });
  }
});

/**
 * Helper to clear cached results (for testing purposes).
 */
export function clearFlRoutesCache(): void {
  resultCache.clear();
}

export default router;
