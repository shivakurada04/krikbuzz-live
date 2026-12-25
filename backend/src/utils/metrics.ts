export const runtimeMetrics = {
  connectedWsClients: 0,
  blockedChatCount: 0,
  failedJobsCount: 0,
  totalAiCalls: 0,
  totalAiDurationMs: 0,
  lastBallBroadcastLatencyMs: 0,

  recordAiCall(durationMs: number) {
    this.totalAiCalls += 1;
    this.totalAiDurationMs += durationMs;
  },

  getAvgAiResponseMs(): number {
    if (this.totalAiCalls === 0) return 0;
    return Math.round(this.totalAiDurationMs / this.totalAiCalls);
  },
};
