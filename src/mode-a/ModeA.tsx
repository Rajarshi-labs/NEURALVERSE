import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, Maximize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import NeuralNetworkCanvas from './NeuralNetworkCanvas';
import { MLP, XOR_SAMPLES, type NetworkSnapshot } from '../engine/mlp';
import './ModeA.css';

type WorkerMessage =
  | { type: 'ready' | 'snapshot'; snapshot: NetworkSnapshot }
  | { type: 'status'; running: boolean };

const INITIAL = new MLP(2026).snapshot();
const LAYER_NAMES = ['INPUT', 'HIDDEN LAYER 01', 'HIDDEN LAYER 02', 'OUTPUT'];

export default function ModeA({ onBack, onImmersive }: { onBack: () => void; onImmersive: () => void }) {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot>(INITIAL);
  const [running, setRunning] = useState(false);
  const [learningRate, setLearningRate] = useState(0.8);
  const [sampleIndex, setSampleIndex] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [workerReady, setWorkerReady] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const sample = XOR_SAMPLES[sampleIndex];

  useEffect(() => {
    const worker = new Worker(new URL('../engine/training.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'ready') {
        setWorkerReady(true);
        setSnapshot(message.snapshot);
      }
      if (message.type === 'snapshot') setSnapshot(message.snapshot);
      if (message.type === 'status') setRunning(message.running);
    };
    worker.onerror = () => {
      setWorkerReady(false);
      setRunning(false);
    };
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const selectedNode = useMemo(() => {
    if (!selected) return null;
    const [layer, neuron] = selected.split(':').map(Number);
    if (!Number.isInteger(layer) || !Number.isInteger(neuron)) return null;
    const incoming = layer > 0
      ? (snapshot.weights[layer - 1]?.[neuron] ?? []).map((weight, source) => ({ source, weight }))
      : [];
    return {
      layer,
      neuron,
      name: LAYER_NAMES[layer] ?? 'NEURON',
      activation: snapshot.activations[layer]?.[neuron] ?? 0,
      weightedInput: snapshot.preActivations[layer]?.[neuron] ?? null,
      bias: layer > 0 ? snapshot.biases[layer - 1]?.[neuron] ?? 0 : null,
      incoming,
    };
  }, [selected, snapshot]);

  const prediction = snapshot.activations[3]?.[0] ?? 0.5;
  const selectNode = useCallback((layer: number, neuron: number) => setSelected(`${layer}:${neuron}`), []);

  const toggleTraining = () => {
    if (!workerReady) return;
    workerRef.current?.postMessage(running ? { type: 'pause' } : { type: 'start', learningRate });
  };

  const reset = () => {
    workerRef.current?.postMessage({ type: 'reset' });
    setSampleIndex(1);
    setSelected(null);
  };

  const chooseSample = (index: number) => {
    setSampleIndex(index);
    workerRef.current?.postMessage({ type: 'sample', index });
  };

  const updateRate = (value: number) => {
    setLearningRate(value);
    workerRef.current?.postMessage({ type: 'rate', learningRate: value });
  };

  return (
    <main className="nv-lab">
      <div className="nv-scene">
        <NeuralNetworkCanvas snapshot={snapshot} onSelect={selectNode} selected={selected} />
      </div>

      <header className="nv-topbar">
        <button className="nv-exit" onClick={onBack} aria-label="Exit Real Intelligence">
          <ArrowLeft size={16} /><span>NEURALVERSE</span>
        </button>
        <div className="nv-wordmark">
          <span className="nv-mark"><i /><i /><i /></span>
          <strong>NEURALVERSE</strong><span className="nv-slash">/</span><span>REAL INTELLIGENCE</span>
        </div>
        <div className="nv-top-actions">
          <span className={`nv-state ${running ? 'is-learning' : ''}`}><i />{running ? 'LEARNING' : workerReady ? 'MODEL READY' : 'CONNECTING'}</span>
          <button className="nv-icon-button" onClick={onImmersive} aria-label="Toggle fullscreen"><Maximize2 size={16} /></button>
        </div>
      </header>

      <section className="nv-scene-heading" aria-label="Experiment information">
        <span>EXPERIMENT 001 / XOR CLASSIFIER</span>
        <h1>Inside a <em>learning mind.</em></h1>
        <p>Click a neuron. Follow its incoming weights. Watch the signal change as the model learns.</p>
      </section>

      <div className="nv-camera-hint"><span>DRAG</span> ORBIT <i /> <span>SCROLL</span> MOVE CLOSER <i /> <span>CLICK</span> INSPECT</div>

      {selectedNode && (
        <aside className="nv-inspector" aria-live="polite">
          <div className="nv-inspector-head">
            <div><span>LIVE MODEL TRACE</span><h2>{selectedNode.name}<b> / {selectedNode.neuron + 1}</b></h2></div>
            <button onClick={() => setSelected(null)} aria-label="Close neuron inspector"><X size={16} /></button>
          </div>
          <div className="nv-neuron-value"><span>ACTIVATION</span><strong>{selectedNode.activation.toFixed(6)}</strong></div>
          <div className="nv-value-track"><i style={{ width: `${Math.max(1, Math.min(100, selectedNode.activation * 100))}%` }} /></div>
          {selectedNode.weightedInput !== null && (
            <div className="nv-equation">
              <span>WEIGHTED INPUT · z = Σ(w × a) + b</span>
              <strong>{selectedNode.weightedInput.toFixed(6)}</strong>
            </div>
          )}
          {selectedNode.bias !== null && <div className="nv-neuron-value nv-bias"><span>BIAS</span><strong>{selectedNode.bias.toFixed(6)}</strong></div>}
          <div className="nv-input-weights">
            <span>INCOMING CONNECTIONS <b>{selectedNode.incoming.length}</b></span>
            {selectedNode.incoming.length > 0 ? (
              <div className="nv-weight-grid">
                {selectedNode.incoming.map(({ source, weight }) => (
                  <div key={source}><span>N{source + 1}</span><b className={weight >= 0 ? 'positive' : 'negative'}>{weight >= 0 ? '+' : ''}{weight.toFixed(3)}</b></div>
                ))}
              </div>
            ) : <p>Input values enter the network here.</p>}
          </div>
          <p className="nv-inspector-note">Values are read from the active model snapshot, not generated for the illustration.</p>
        </aside>
      )}

      <section className="nv-bottom-dock">
        <div className="nv-dataset">
          <div className="nv-dock-label"><span>INPUT SIGNAL</span><b>XOR DATASET</b></div>
          <div className="nv-samples" role="group" aria-label="Choose XOR input sample">
            {XOR_SAMPLES.map((item, index) => (
              <button key={item.label} className={sampleIndex === index ? 'active' : ''} onClick={() => chooseSample(index)} aria-pressed={sampleIndex === index}>
                <span>{item.input[0]}</span><i /> <span>{item.input[1]}</span><b>→ {item.target}</b>
              </button>
            ))}
          </div>
          <div className="nv-inference-readout"><span>OUTPUT</span><strong>{prediction.toFixed(4)}</strong><b>{prediction >= 0.5 ? 'CLASS 1' : 'CLASS 0'}</b><i /> <span>TARGET {sample.target}</span></div>
        </div>

        <div className="nv-training">
          <div className="nv-training-top">
            <button className="nv-train-button" onClick={toggleTraining} disabled={!workerReady} aria-label={running ? 'Pause training' : 'Start training'}>
              {running ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
              <span>{running ? 'PAUSE' : 'TRAIN MODEL'}</span>
            </button>
            <button className="nv-reset-button" onClick={reset} aria-label="Reset model to initial weights" title="Reset model"><RotateCcw size={15} /></button>
            <span className="nv-worker-status"><i /> BACKPROPAGATION · WEB WORKER</span>
          </div>
          <label className="nv-learning-rate"><span>LEARNING RATE <b>{learningRate.toFixed(2)}</b></span><input aria-label="Learning rate" type="range" min="0.05" max="1.8" step="0.05" value={learningRate} onChange={(event) => updateRate(Number(event.target.value))} /></label>
        </div>

        <div className="nv-metrics">
          <div><span>EPOCH</span><strong>{snapshot.epoch.toLocaleString('en-US')}</strong></div>
          <div><span>LOSS · BCE</span><strong>{snapshot.loss.toFixed(5)}</strong></div>
          <div><span>ACCURACY</span><strong>{(snapshot.accuracy * 100).toFixed(0)}<i>%</i></strong></div>
        </div>
      </section>
    </main>
  );
}
