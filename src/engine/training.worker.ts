import { MLP, XOR_SAMPLES, type NetworkSnapshot } from './mlp';

type Command =
  | { type: 'start'; learningRate: number }
  | { type: 'pause' }
  | { type: 'reset' }
  | { type: 'sample'; index: number }
  | { type: 'rate'; learningRate: number };

const scope = self as unknown as { postMessage: (message: unknown) => void; onmessage: ((event: MessageEvent<Command>) => void) | null };
let model = new MLP(2026);
let running = false;
let learningRate = 0.8;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastPublish = 0;
let currentInput: [number, number] = [0, 1];

function publish(snapshot: NetworkSnapshot, force = false) {
  const now = performance.now();
  if (force || now - lastPublish > 60) {
    scope.postMessage({ type: 'snapshot', snapshot });
    lastPublish = now;
  }
}

function tick() {
  if (!running) return;
  let snapshot = model.snapshot();
  for (let i = 0; i < 8; i += 1) snapshot = model.trainEpoch(learningRate);
  model.evaluate(currentInput);
  publish(model.snapshot());
  timer = setTimeout(tick, 16);
}

scope.onmessage = (event: MessageEvent<Command>) => {
  const command = event.data;
  if (command.type === 'start') {
    learningRate = command.learningRate;
    if (!running) {
      running = true;
      scope.postMessage({ type: 'status', running });
      tick();
    }
  } else if (command.type === 'pause') {
    running = false;
    if (timer) clearTimeout(timer);
    scope.postMessage({ type: 'status', running });
    publish(model.snapshot(), true);
  } else if (command.type === 'reset') {
    running = false;
    if (timer) clearTimeout(timer);
    model = new MLP(2026);
    currentInput = [0, 1];
    scope.postMessage({ type: 'status', running });
    publish(model.snapshot(), true);
  } else if (command.type === 'sample') {
    const sample = XOR_SAMPLES[Math.max(0, Math.min(XOR_SAMPLES.length - 1, command.index))];
    currentInput = sample.input;
    model.evaluate(currentInput);
    publish(model.snapshot(), true);
  } else if (command.type === 'rate') {
    learningRate = Math.max(0.01, Math.min(2, command.learningRate));
  }
};

scope.postMessage({ type: 'ready', snapshot: model.snapshot() });