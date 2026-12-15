import { describe, expect, it, vi } from 'vitest';

describe('training worker pause semantics', () => {
  it('does not advance or publish another epoch after pause acknowledgement', async () => {
    vi.useFakeTimers();
    const postMessage = vi.fn();
    const fakeScope: {
      postMessage: typeof postMessage;
      onmessage: ((event: MessageEvent<unknown>) => void) | null;
    } = {
      postMessage,
      onmessage: null,
    };

    vi.stubGlobal('self', fakeScope);
    vi.resetModules();

    try {
      await import('./training.worker');
      const dispatch = (data: unknown) => {
        fakeScope.onmessage?.({ data } as MessageEvent<unknown>);
      };

      dispatch({ type: 'start', learningRate: 0.01 });
      await vi.advanceTimersByTimeAsync(180);
      dispatch({ type: 'pause' });

      const atPause = postMessage.mock.calls.map((call) => call[0] as Record<string, unknown>);
      const pauseAck = atPause.filter((message) =>
        message.type === 'status' && message.running === false,
      ).at(-1);

      expect(pauseAck).toBeDefined();
      expect(pauseAck?.epoch).toBeGreaterThan(0);
      const snapshotsAtPause = atPause.filter((message) => message.type === 'snapshot').length;

      await vi.advanceTimersByTimeAsync(600);

      const afterWait = postMessage.mock.calls.map((call) => call[0] as Record<string, unknown>);
      expect(afterWait.filter((message) => message.type === 'snapshot')).toHaveLength(snapshotsAtPause);
      const finalStatus = afterWait.filter((message) => message.type === 'status').at(-1);
      expect(finalStatus?.epoch).toBe(pauseAck?.epoch);
      expect(finalStatus?.running).toBe(false);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
