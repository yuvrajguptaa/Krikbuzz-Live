const metricsState = {
  startedAt: new Date().toISOString(),
  moderation: {
    checked: 0,
    allowed: 0,
    blocked: 0,
    unavailable: 0,
  },
  commentary: {
    queued: 0,
    aiGenerated: 0,
    fallbackGenerated: 0,
    failed: 0,
    avgLatencyMs: 0,
  },
  ws: {
    totalBroadcasts: 0,
    replaysServed: 0,
    bufferOverflows: 0,
  },
};

let commentarySamples = 0;

export function incModeration(field) {
  if (field in metricsState.moderation) {
    metricsState.moderation[field] += 1;
  }
}

export function recordCommentaryOutcome(outcome, latencyMs = 0) {
  if (outcome === 'queued') metricsState.commentary.queued += 1;
  if (outcome === 'ai') metricsState.commentary.aiGenerated += 1;
  if (outcome === 'fallback') metricsState.commentary.fallbackGenerated += 1;
  if (outcome === 'failed') metricsState.commentary.failed += 1;
  if (latencyMs > 0) {
    commentarySamples += 1;
    metricsState.commentary.avgLatencyMs = Math.round(
      metricsState.commentary.avgLatencyMs +
        (latencyMs - metricsState.commentary.avgLatencyMs) / commentarySamples
    );
  }
}

export function incWsMetric(field) {
  if (field in metricsState.ws) {
    metricsState.ws[field] += 1;
  }
}

export function getMetricsSnapshot() {
  return structuredClone(metricsState);
}
