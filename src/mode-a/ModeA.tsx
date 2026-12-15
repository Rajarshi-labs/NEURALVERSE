import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, BrainCircuit, ChevronDown, CirclePause, CirclePlay, Cpu, Gauge, MousePointer2, RotateCcw, SlidersHorizontal, Sparkles, Zap } from 'lucide-react';
import NeuralNetworkCanvas from './NeuralNetworkCanvas';
import { MLP, XOR_SAMPLES, type NetworkSnapshot } from '../engine/mlp';

type WorkerMessage =
  | { type: 'ready' | 'snapshot'; snapshot: NetworkSnapshot }
  | { type: 'status'; running: boolean };

const INITIAL = new MLP(2026).snapshot();

export default function ModeA({ onBack, onImmersive }: { onBack: () => void; onImmersive: () => void }) {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot>(INITIAL);
  const [running, setRunning] = useState(false);
  const [learningRate, setLearningRate] = useState(0.8);
  const [sampleIndex, setSampleIndex] = useState(1);
  const [selected, setSelected] = useState<string | null>('2:3');
  const [history, setHistory] = useState<number[]>([0.693]);
  const [workerReady, setWorkerReady] = useState(false);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../engine/training.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'ready') { setWorkerReady(true); setSnapshot(message.snapshot); }
      if (message.type === 'snapshot') {
        setSnapshot(message.snapshot);
        setHistory((items) => [...items.slice(-83), message.snapshot.loss]);
      }
      if (message.type === 'status') setRunning(message.running);
    };
    worker.onerror = () => { setWorkerReady(false); setRunning(false); };
    return () => { worker.terminate(); workerRef.current = null; };
  }, []);

  const selectedNode = useMemo(() => {
    if (!selected) return null;
    const [layer, neuron] = selected.split(':').map(Number);
    return { layer, neuron, activation: snapshot.activations[layer]?.[neuron] ?? 0, bias: snapshot.biases[layer - 1]?.[neuron] ?? 0 };
  }, [selected, snapshot]);
  const prediction = snapshot.activations[3]?.[0] ?? 0.5;
  const sample = XOR_SAMPLES[sampleIndex];

  const toggleTraining = () => {
    if (!workerReady) return;
    workerRef.current?.postMessage(running ? { type: 'pause' } : { type: 'start', learningRate });
  };
  const reset = () => {
    workerRef.current?.postMessage({ type: 'reset' });
    setHistory([0.693]); setSampleIndex(1); setSelected('2:3');
  };
  const chooseSample = (index: number) => {
    setSampleIndex(index);
    workerRef.current?.postMessage({ type: 'sample', index });
  };
  const updateRate = (value: number) => {
    setLearningRate(value);
    workerRef.current?.postMessage({ type: 'rate', learningRate: value });
  };
  const selectNode = useCallback((layer: number, neuron: number) => setSelected(`${layer}:${neuron}`), []);

  return <main className="workspace mode-a-workspace">
    <header className="workspace-topbar">
      <button className="back-button" onClick={onBack}><ArrowLeft size={16} /> <span>UNIVERSE</span></button>
      <div className="workspace-brand"><span className="brand-mark small"><i /><i /><i /></span> NEURALVERSE <span className="brand-divider">/</span> <span className="brand-muted">REAL INTELLIGENCE</span></div>
      <div className="topbar-actions"><span className="live-status"><i /> SYSTEM ONLINE</span><button className="icon-button" onClick={onImmersive} aria-label="Toggle immersive mode"><MousePointer2 size={16} /></button></div>
    </header>

    <div className="workspace-grid">
      <aside className="control-rail">
        <div className="rail-heading"><span>01 / MODEL</span><ChevronDown size={14} /></div>
        <div className="model-chip"><div className="model-icon"><BrainCircuit size={18} /></div><div><strong>XOR CLASSIFIER</strong><small>Multilayer perceptron</small></div></div>
        <div className="control-section"><span className="eyebrow">ARCHITECTURE</span><div className="architecture-row"><b>2</b><span>—</span><b>8</b><span>—</span><b>8</b><span>—</span><b>1</b></div><div className="architecture-caption">INPUT / 2 HIDDEN / OUTPUT</div></div>
        <div className="control-section"><span className="eyebrow">TRAINING CONTROL</span><div className="rate-heading"><span>Learning rate</span><strong>{learningRate.toFixed(2)}</strong></div><input aria-label="Learning rate" type="range" min="0.05" max="1.8" step="0.05" value={learningRate} onChange={(event) => updateRate(Number(event.target.value))} /><div className="range-ends"><span>STABLE</span><span>AGGRESSIVE</span></div>
          <div className="training-actions"><button className="primary-action" onClick={toggleTraining} disabled={!workerReady}>{running ? <CirclePause size={16} /> : <CirclePlay size={16} />}{running ? 'PAUSE TRAINING' : 'START TRAINING'}</button><button className="square-action" onClick={reset} aria-label="Reset model"><RotateCcw size={16} /></button></div>
          <small className="worker-note">{workerReady ? 'TRAINING RUNS IN A DEDICATED WEB WORKER' : 'INITIALIZING TRAINING WORKER…'}</small>
        </div>
        <div className="control-section"><span className="eyebrow">INPUT DATASET</span><div className="sample-list">{XOR_SAMPLES.map((item, index) => <button key={item.label} className={`sample-button ${sampleIndex === index ? 'active' : ''}`} onClick={() => chooseSample(index)}><span className="sample-dot" />{item.label}<span className="sample-target">{item.target}</span></button>)}</div></div>
        <div className="rail-foot"><div className="hardware-line"><Cpu size={14} /><span>COMPUTE / CPU WORKER</span></div><div className="hardware-line"><Gauge size={14} /><span>RENDER / WEBGL 2</span></div></div>
      </aside>

      <section className="visual-column">
        <div className="visual-heading"><div><span className="eyebrow">LIVE NEURAL TOPOLOGY / 001</span><h1>Network <em>observatory</em></h1></div><div className="visual-meta"><span>2—8—8—1</span><span className="meta-dot" /> <span>19 NODES / 88 EDGES</span></div></div>
        <div className="network-panel"><NeuralNetworkCanvas snapshot={snapshot} onSelect={selectNode} selected={selected} /><div className="panel-corner top-left">FIG. 01 <span>·</span> XOR / MLP</div><div className="panel-corner bottom-right">LIVE WEIGHT FIELD <span>·</span> REV {snapshot.epoch.toString().padStart(6, '0')}</div><div className="network-legend"><span><i className="legend-blue" /> POSITIVE WEIGHT</span><span><i className="legend-violet" /> NEGATIVE WEIGHT</span></div></div>
        <div className="readout-grid"><div className="readout-card"><span className="eyebrow">EPOCH</span><strong>{snapshot.epoch.toLocaleString('en-US')}</strong><small>OPTIMIZATION STEPS</small></div><div className="readout-card"><span className="eyebrow">BINARY CROSS-ENTROPY</span><strong>{snapshot.loss.toFixed(4)}</strong><small>LOSS / LOWER IS BETTER</small></div><div className="readout-card"><span className="eyebrow">TRAINING ACCURACY</span><strong>{(snapshot.accuracy * 100).toFixed(0)}<sup>%</sup></strong><small>LAST EPOCH / 4 SAMPLES</small></div><div className="readout-card"><span className="eyebrow">CURRENT OUTPUT</span><strong>{prediction.toFixed(3)}</strong><small>INPUT {sample.input.join(' · ')}</small></div></div>
      </section>

      <aside className="inspector-rail">
        <div className="rail-heading"><span>02 / INSPECTOR</span><SlidersHorizontal size={14} /></div>
        <div className="inspector-block"><span className="eyebrow">SELECTED NEURON</span><div className="inspector-title"><div className="selected-orb"><Activity size={18} /></div><div><strong>{selectedNode ? `LAYER ${selectedNode.layer + 1} / NODE ${selectedNode.neuron + 1}` : 'NO SELECTION'}</strong><small>{selectedNode ? ['INPUT NEURON', 'HIDDEN NEURON', 'HIDDEN NEURON', 'OUTPUT NEURON'][selectedNode.layer] : 'SELECT A NODE IN THE SCENE'}</small></div></div>
          {selectedNode && <><div className="inspector-value"><span>ACTIVATION</span><strong>{selectedNode.activation.toFixed(5)}</strong></div><div className="activation-track"><i style={{ width: `${Math.max(2, selectedNode.activation * 100)}%` }} /></div><div className="inspector-value"><span>BIAS</span><strong>{selectedNode.bias.toFixed(5)}</strong></div><div className="inspector-value"><span>OUTPUT RANGE</span><strong>0.0 — 1.0</strong></div></>}
        </div>
        <div className="inspector-block"><span className="eyebrow">CURRENT INFERENCE</span><div className="inference-input"><span>INPUT A</span><b>{sample.input[0]}</b><span>INPUT B</span><b>{sample.input[1]}</b></div><div className="prediction-box"><div><span className="eyebrow">PREDICTED VALUE</span><strong>{prediction.toFixed(5)}</strong></div><div className={`prediction-class ${prediction >= 0.5 ? 'class-one' : ''}`}>{prediction >= 0.5 ? 'CLASS 1' : 'CLASS 0'}</div></div><div className="target-line"><span>EXPECTED TARGET</span><strong>{sample.target}</strong></div></div>
        <div className="inspector-block loss-block"><div className="loss-heading"><span className="eyebrow">LOSS HISTORY</span><span><Activity size={12} /> LIVE</span></div><div className="loss-chart"><svg viewBox="0 0 260 76" preserveAspectRatio="none" role="img" aria-label="Training loss history"><defs><linearGradient id="lossFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7b8cff" stopOpacity="0.28"/><stop offset="100%" stopColor="#7b8cff" stopOpacity="0"/></linearGradient></defs><path d={`${history.map((value, index) => `${index === 0 ? 'M' : 'L'} ${(index / Math.max(1, history.length - 1)) * 260} ${72 - Math.min(1, value / 1.2) * 64}`).join(' ')} L 260 76 L 0 76 Z`} fill="url(#lossFill)"/><path d={history.map((value, index) => `${index === 0 ? 'M' : 'L'} ${(index / Math.max(1, history.length - 1)) * 260} ${72 - Math.min(1, value / 1.2) * 64}`).join(' ')} fill="none" stroke="#9c9cff" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/></svg></div><div className="chart-labels"><span>START</span><span>TRAINING PROGRESS</span><span>NOW</span></div></div>
        <div className="inspector-footer"><Sparkles size={14} /><span>VALUES ARE READ DIRECTLY FROM THE ACTIVE MODEL</span></div>
      </aside>
    </div>
    <footer className="workspace-footer"><span><Zap size={13} /> NEURALVERSE / EXPERIMENT 001</span><span>BACKPROPAGATION <i /> SIGMOID ACTIVATION <i /> STOCHASTIC GRADIENT DESCENT</span><span>BUILD 0.1.0</span></footer>
  </main>;
}