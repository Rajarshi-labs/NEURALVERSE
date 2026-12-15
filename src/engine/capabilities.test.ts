import { describe, expect, it } from 'vitest';
import { probeGraphicsCapabilities } from './capabilities';

describe('graphics capability probe', () => {
  it('is exported as an async browser capability probe', () => {
    expect(typeof probeGraphicsCapabilities).toBe('function');
    expect(probeGraphicsCapabilities.constructor.name).toBe('AsyncFunction');
  });
});