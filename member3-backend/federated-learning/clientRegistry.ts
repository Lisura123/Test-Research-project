import { loadClientUpdatesCsv, loadGlobalModelsCsv } from './dataLoader';

export type NetworkProtocol = 'wifi' | 'lora' | 'gsm';

export interface ClientRegistration {
  clientId: string;
  protocol: NetworkProtocol;
}

/**
 * Static registry of the 6 ESP32 sites from the dataset with assigned network protocols.
 */
export const CLIENT_REGISTRY: ClientRegistration[] = [
  { clientId: 'ESP32-SITE-A', protocol: 'wifi' },
  { clientId: 'ESP32-SITE-B', protocol: 'wifi' },
  { clientId: 'ESP32-SITE-C', protocol: 'lora' },
  { clientId: 'ESP32-SITE-D', protocol: 'lora' },
  { clientId: 'ESP32-SITE-E', protocol: 'gsm' },
  { clientId: 'ESP32-SITE-F', protocol: 'gsm' },
];

/**
 * Computes a client's reliability score (0.0 to 1.0) based on update history up to upToRoundId.
 * Factors in:
 * - Fraction of rounds where status was "RECEIVED" vs "DROPPED"
 * - Recency/timeliness of sent_at relative to global model published_at
 *
 * @param clientId Client ID (e.g. "ESP32-SITE-A")
 * @param upToRoundId Maximum round ID to consider in history
 * @returns Reliability score between 0.0 and 1.0
 */
export function computeReliability(clientId: string, upToRoundId: number): number {
  if (upToRoundId <= 0) {
    return 1.0;
  }

  const allUpdates = loadClientUpdatesCsv();
  const globalRounds = loadGlobalModelsCsv();
  const globalRoundMap = new Map(globalRounds.map((g) => [g.round_id, g]));

  const clientHistory = allUpdates.filter(
    (u) => u.client_id === clientId && u.round_id <= upToRoundId
  );

  if (clientHistory.length === 0) {
    return 1.0;
  }

  let totalScore = 0;

  for (const update of clientHistory) {
    if (update.status !== 'RECEIVED') {
      // DROPPED / TIMEOUT update receives 0 score for this round
      continue;
    }

    let roundScore = 1.0;

    if (update.sent_at) {
      const globRound = globalRoundMap.get(update.round_id);
      if (globRound && globRound.published_at) {
        const sentTime = new Date(update.sent_at).getTime();
        const publishedTime = new Date(globRound.published_at).getTime();

        // Penalize slightly if update arrived after published_at deadline
        if (sentTime > publishedTime) {
          const hoursLate = (sentTime - publishedTime) / (1000 * 60 * 60);
          const penalty = Math.min(0.5, hoursLate * 0.1);
          roundScore = Math.max(0.5, 1.0 - penalty);
        }
      }
    }

    totalScore += roundScore;
  }

  const reliability = totalScore / clientHistory.length;
  return Math.min(1.0, Math.max(0.0, reliability));
}

/**
 * Selects eligible client IDs for a given round based on prior reliability scores.
 * For round 1 (no prior history), returns all registered clients.
 * For subsequent rounds, includes clients meeting minReliability threshold.
 *
 * @param roundId FL round number
 * @param minReliability Minimum reliability score required (default 0.5)
 * @returns Array of eligible client IDs
 */
export function selectClientsForRound(
  roundId: number,
  minReliability: number = 0.5
): string[] {
  if (roundId <= 1) {
    return CLIENT_REGISTRY.map((c) => c.clientId);
  }

  const priorRoundId = roundId - 1;
  const eligibleClients: string[] = [];

  for (const client of CLIENT_REGISTRY) {
    const reliability = computeReliability(client.clientId, priorRoundId);
    if (reliability >= minReliability) {
      eligibleClients.push(client.clientId);
    }
  }

  return eligibleClients;
}
