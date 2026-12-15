import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import CinematicNetworkCanvas from './CinematicNetworkCanvas';
import { MLP, XOR_SAMPLES, type NetworkSnapshot } from '../engine/mlp';
import './ModeA.css';

type WorkerMessage =
  | { type: 'ready' | 'snapshot'; snapshot: NetworkSnapshot }
  | { type: 'status'; running: boolean };

const INITIAL = new MLP(2026).snapshot();
const LAYER_NAMES = ['INPUT FIELD', 'FEATURE FIELD 01', 'FEATURE FIELD 02', 'FEATURE FIELD 03', 'OUTPUT'];

export default function ModeA({ onBack, onImmersive }: { onBack: () => void; onImmersive: () => void }) {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot>(INITIAL);
  const [running, setRunning] = useState(false);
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

  const prediction = snapshot.activations[snapshot.activations.length - 1]?.[0] ?? 0.5;
  const selectNode = useCallback((layer: number, neuron: number) => setSelected(layer + ':' + neuron), []);

  const toggleTraining = () => {
    if (!workerReady) return;
    if (running) {
      // Update the interface immediately; the worker then acknowledges its final epoch.
      setRunning(false);
      workerRef.current?.postMessage({ type: 'pause' });
    } else {
      setRunning(true);
      workerRef.current?.postMessage({ type: 'start', learningRate: 0.01 });
    }
  };

  const reset = () => {
    setRunning(false);
    workerRef.current?.postMessage({ type: 'reset' });
    setSampleIndex(1);
    setSelected(null);
  };

  const chooseSample = (index: number) => {
    setSampleIndex(index);
    workerRef.current?.postMessage({ type: 'sample', index });
  };

  return (
    <main className="nv-lab">
      <CinematicNetworkCanvas snapshot={snapshot} onSelect={selectNode} selected={selected} running={running} />
      <div className="nv-vignette" />

      <header className="nv-cinema-top">
        <button className="nv-exit" onClick={onBack} aria-label="Exit Real Intelligence">
          <ArrowLeft size={15} /><span>NEURALVERSE</span>
        </button>
        <div className="nv-cinema-id">REAL INTELLIGENCE <i /> FIELD 001</div>
        <div className="nv-cinema-right">
          <span className={'nv-state ' + (running ? 'is-learning' : '')}>
            <i />{running ? 'TRAINING LIVE' : workerReady ? 'PAUSED' : 'INITIALISING'}
          </span>
          <button className="nv-icon-button" onClick={onImmersive} aria-label="Toggle fullscreen"><Maximize2 size={15} /></button>
        </div>
      </header>

      <section className="nv-title-sequence" aria-label="Real Intelligence">
        <span>NEURALVERSE / A LIVE COMPUTATIONAL ENVIRONMENT</span>
        <h1>THE SHAPE<br />OF <em>THOUGHT.</em></h1>
        <p>A neural network rendered from its actual computation.</p>
      </section>

      <section className="nv-hud" aria-label="Live neural network controls">
        <div className="nv-readouts">
          <div><span>EPOCH</span><strong>{snapshot.epoch.toLocaleString('en-US')}</strong></div>
          <i />
          <div><span>LOSS</span><strong>{snapshot.loss.toFixed(5)}</strong></div>
          <i />
          <div><span>ACCURACY</span><strong>{(snapshot.accuracy * 100).toFixed(0)}<small>%</small></strong></div>
          <i />
          <div className="nv-output-readout"><span>LIVE OUTPUT</span><strong>{prediction.toFixed(4)} <small>/ {sample.target}</small></strong></div>
        </div>

        <div className="nv-control-cluster">
          <button className="nv-train" onClick={toggleTraining} disabled={!workerReady}>
            {running ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            <span>{running ? 'PAUSE' : 'TRAIN'}</span>
          </button>
          <button className="nv-reset" onClick={reset} aria-label="Reset network" title="Reset network">
            <RotateCcw size={15} />
          </button>
          <div className="nv-sample-switch" aria-label="Input sample">
            <span>INPUT</span>
            {XOR_SAMPLES.map((item, index) => (
              <button
                key={item.label}
                className={sampleIndex === index ? 'active' : ''}
                onClick={() => chooseSample(index)}
                aria-label={'Input ' + item.input[0] + ', ' + item.input[1] + ', target ' + item.target}
                aria-pressed={sampleIndex === index}
              >
                {item.input[0]}{item.input[1]}
              </button>
            ))}
          </div>
        </div>

        <div className="nv-flight-help">
          <span>W A S D <b>MOVE</b></span><i />
          <span>DRAG <b>LOOK</b></span><i />
          <span>CLICK <b>INSPECT</b></span>
        </div>
      </section>

      {selectedNode && (
        <aside className="nv-inspector" aria-live="polite">
          <div className="nv-inspector-top">
            <div><span>LIVE NEURON TRACE</span><h2>{selectedNode.name} <b>/ {String(selectedNode.neuron + 1).padStart(2, '0')}</b></h2></div>
            <button onClick={() => setSelected(null)} aria-label="Close neuron trace"><X size={16} /></button>
          </div>
          <div className="nv-inspector-value"><span>ACTIVATION</span><strong>{selectedNode.activation.toFixed(6)}</strong></div>
          <div className="nv-activation-track"><i style={{ width: (Math.max(0, Math.min(1, selectedNode.layer === 0 || selectedNode.layer === 4 ? selectedNode.activation : (selectedNode.activation + 1) * 0.5)) * 100) + '%' }} /></div>
          {selectedNode.weightedInput !== null && (
            <div className="nv-inspector-equation"><span>z = Σ(w × a) + b</span><strong>{selectedNode.weightedInput.toFixed(6)}</strong></div>
          )}
          {selectedNode.bias !== null && (
            <div className="nv-inspector-value"><span>BIAS</span><strong>{selectedNode.bias.toFixed(6)}</strong></div>
          )}
          <div className="nv-incoming">
            <span>INCOMING WEIGHTS <b>{selectedNode.incoming.length}</b></span>
            <div>
              {selectedNode.incoming.map(({ source, weight }) => (
                <p key={source}><small>N{String(source + 1).padStart(2, '0')}</small><strong className={weight >= 0 ? 'positive' : 'negative'}>{weight >= 0 ? '+' : ''}{weight.toFixed(4)}</strong></p>
              ))}
            </div>
          </div>
        </aside>
      )}
    </main>
  );
}
