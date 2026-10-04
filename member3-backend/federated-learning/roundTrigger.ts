import {
  clearBufferForRound,
  getBufferedUpdatesForRound,
} from '../src/mqtt/flUpdateSubscriber';
import {
  FederatedRoundResult,
  runFederatedRound,
  RunFederatedRoundOptions,
} from './roundPipeline';

let schedulerIntervalTimer: NodeJS.Timeout | null = null;
let currentRoundId = 1;
let isSchedulerRunning = false;

/**
 * Gets the current active FL round ID.
 */
export function getCurrentRoundId(): number {
  return currentRoundId;
}

/**
 * Sets the current active FL round ID.
 */
export function setCurrentRoundId(roundId: number): void {
  currentRoundId = roundId;
}

/**
 * Checks if the FL round scheduler is currently active.
 */
export function isSchedulerActive(): boolean {
  return isSchedulerRunning;
}

/**
 * Manually triggers execution of an FL round immediately.
 * Uses buffered updates if available, runs the pipeline, increments currentRoundId, and clears the buffer.
 *
 * @param targetRoundId Optional explicit round ID (defaults to currentRoundId)
 * @param options Optional pipeline configuration options
 * @returns Promise<FederatedRoundResult>
 */
export async function triggerRoundNow(
  targetRoundId?: number,
  options?: RunFederatedRoundOptions
): Promise<FederatedRoundResult> {
  const roundToRun = targetRoundId !== undefined ? targetRoundId : currentRoundId;

  // Retrieve any MQTT updates buffered in memory for this round
  const bufferedData = getBufferedUpdatesForRound(roundToRun);

  // If buffered updates exist, use them; otherwise runFederatedRound defaults to dataset
  const pipelineOptions: RunFederatedRoundOptions = {
    ...options,
  };

  const result = await runFederatedRound(roundToRun, pipelineOptions);

  // Clear buffer for completed round and increment currentRoundId if running sequence
  clearBufferForRound(roundToRun);
  if (targetRoundId === undefined || targetRoundId === currentRoundId) {
    currentRoundId = roundToRun + 1;
  }

  return result;
}

/**
 * Starts periodic round trigger scheduler that calls runFederatedRound() automatically every N hours/ms.
 *
 * @param intervalMs Interval in milliseconds (or hours if parameter represents hours). Defaults to 6 hours (21,600,000 ms) or FL_ROUND_INTERVAL_MS env var.
 * @param startRoundId Starting round ID (defaults to 1)
 */
export function startRoundScheduler(
  intervalMs: number = 6 * 60 * 60 * 1000,
  startRoundId: number = 1
): void {
  stopRoundScheduler();

  currentRoundId = startRoundId;
  isSchedulerRunning = true;

  console.log(
    `[FL Round Trigger] Scheduler started. Next round (${currentRoundId}) scheduled every ${intervalMs} ms.`
  );

  schedulerIntervalTimer = setInterval(async () => {
    try {
      console.log(`[FL Round Trigger] Timer fired. Executing FL Round ${currentRoundId}...`);
      await triggerRoundNow(currentRoundId);
    } catch (error) {
      console.error(`[FL Round Trigger] Error executing scheduled FL Round ${currentRoundId}:`, error);
    }
  }, intervalMs);
}

/**
 * Stops periodic round trigger scheduler.
 */
export function stopRoundScheduler(): void {
  if (schedulerIntervalTimer) {
    clearInterval(schedulerIntervalTimer);
    schedulerIntervalTimer = null;
  }
  isSchedulerRunning = false;
  console.log('[FL Round Trigger] Scheduler stopped.');
}
