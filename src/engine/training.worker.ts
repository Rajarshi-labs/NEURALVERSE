import { MLP, XOR_SAMPLES, type NetworkSnapshot } from './mlp';

type Command =
  | { type: 'start'; learningRate: number }
  | { type: 'pause' }
  | { type: 'reset' }
  | { type: 'sample'; index: number }
  | { type: 'rate'; learningRate: number };

type StatusMessage = { type: 'status'; running: boolean; epoch: number; runToken: number };
type SnapshotMessage = { type: 'snapshot'; snapshot: NetworkSnapshot; runToken: number };
type ReadyMessage = { type: 'ready'; snapshot: NetworkSnapshot; runToken: number };

const scope = self as unknown as {
  postMessage: (message: StatusMessage | SnapshotMessage | ReadyMessage) => void;
  onmessage: ((event: MessageEvent<Command>) => void) | null;
};

let model = new MLP(2026);
let running = false;
let learningRate = 0.01;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastPublish = 0;
let currentInput: [number, number] = [0, 1];
let runToken = 0;

function postStatus() {
  scope.postMessage({ type: 'status', running, epoch: model.epoch, runToken });
}

function publish(force = false) {
  const now = performance.now();
  if (force || now - lastPublish >= 50) {
    scope.postMessage({ type: 'snapshot', snapshot: model.snapshot(), runToken });
    lastPublish = now;
  }
}

function clearScheduledTick() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function stopTraining() {
  running = false;
  runToken += 1;
  clearScheduledTick();
}

function tick(token: number) {
  // The token makes a pause/reset authoritative. A queued callback from an
  // older run cannot perform another optimizer step after the command.
  if (!running || token !== runToken) return;

  model.trainEpoch(learningRate);
  model.evaluate(currentInput);
  publish();

  if (running && token === runToken) {
    timer = setTimeout(() => tick(token), 24);
  }
}

scope.onmessage = (event: MessageEvent<Command>) => {
  const command = event.data;

  if (command.type === 'start') {
    learningRate = Math.max(0.0001, Math.min(0.1, command.learningRate));
    if (!running) {
      running = true;
      runToken += 1;
      postStatus();
      const token = runToken;
      timer = setTimeout(() => tick(token), 0);
    }
    return;
  }

  if (command.type === 'pause') {
    stopTraining();
    // Deliver a final authoritative snapshot before the pause acknowledgement.
    publish(true);
    postStatus();
    return;
  }

  if (command.type === 'reset') {
    stopTraining();
    model = new MLP(2026);
    currentInput = [0, 1];
    model.evaluate(currentInput);
    publish(true);
    postStatus();
    return;
  }

  if (command.type === 'sample') {
    const index = Math.max(0, Math.min(XOR_SAMPLES.length - 1, command.index));
    currentInput = XOR_SAMPLES[index].input;
    model.evaluate(currentInput);
    publish(true);
    return;
  }

  if (command.type === 'rate') {
    learningRate = Math.max(0.0001, Math.min(0.1, command.learningRate));
  }
};

scope.postMessage({ type: 'ready', snapshot: model.snapshot(), runToken });
