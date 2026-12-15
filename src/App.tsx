import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, AudioWaveform, Expand, Github, Layers3, Orbit, ShieldCheck, Sparkles, X } from 'lucide-react';
import NeuralBackdrop from './components/NeuralBackdrop';
import ModeA from './mode-a/ModeA';

type View = 'home' | 'intelligence' | 'universe';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [immersive, setImmersive] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const enterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      setImmersive(Boolean(document.fullscreenElement) || true);
    } catch {
      setImmersive(true);
    }
  };
  const exitFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    setImmersive(false);
  };
  useEffect(() => {
    const sync = () => setImmersive(Boolean(document.fullscreenElement));
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setImmersive(false); setShowAbout(false); }
      if (view === 'home' && event.key.toLowerCase() === 'a') setView('intelligence');
      if (view === 'home' && event.key.toLowerCase() === 'b') setView('universe');
    };
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('fullscreenchange', sync); window.removeEventListener('keydown', key); };
  }, [view]);

  const goHome = () => { void exitFullscreen(); setView('home'); };
  const onImmersive = () => { if (document.fullscreenElement || immersive) void exitFullscreen(); else void enterFullscreen(); };

  if (view === 'intelligence') return <ModeA onBack={goHome} onImmersive={onImmersive} />;
  if (view === 'universe') return <main className="universe-preview">
    <NeuralBackdrop density={560} />
    <header className="site-header"><button className="wordmark" onClick={goHome}><span className="brand-mark"><i /><i /><i /></span> NEURALVERSE</button><button className="nav-link" onClick={goHome}><X size={15}/> EXIT WORLD</button></header>
    <section className="universe-content"><div className="status-kicker"><span className="status-pulse"/> WORLD 02 <b>/</b> IN DEVELOPMENT</div><div className="universe-glyph"><Orbit size={44} strokeWidth={1}/></div><h1>Artificial<br/><em>Universe.</em></h1><p>A standalone generative world is being engineered: procedural structures, GPU particle dynamics, custom shader systems and a physics playground. It will ship as its own experience—not a reskin of the intelligence lab.</p><div className="development-progress"><span>ENGINEERING QUEUE</span><div><i/></div><strong>UP NEXT</strong></div><button className="outline-button" onClick={goHome}><ArrowRight size={16}/> RETURN TO THE UNIVERSE HUB</button></section>
    <div className="universe-foot"><span>INDEPENDENT SIMULATION / NO MODEL DEPENDENCY</span><span>NEURALVERSE LABS © 2026</span></div>
  </main>;

  return <main className="home-shell">
    <NeuralBackdrop density={520} className="home-backdrop" />
    <div className="ambient-glow glow-one"/><div className="ambient-glow glow-two"/>
    <header className="site-header">
      <button className="wordmark" onClick={goHome} aria-label="NEURALVERSE home"><span className="brand-mark"><i/><i/><i/></span> NEURALVERSE</button>
      <nav className="main-nav"><button onClick={() => setView('intelligence')}>INTELLIGENCE <span>01</span></button><button onClick={() => setView('universe')}>UNIVERSE <span>02</span></button><button onClick={() => setShowAbout(true)}>ABOUT</button></nav>
      <div className="header-right"><span className="system-indicator"><i/> SYSTEM ACTIVE</span><button className="fullscreen-button" onClick={onImmersive}><Expand size={14}/> <span>IMMERSIVE</span></button></div>
    </header>

    <section className="hero-section">
      <div className="hero-copy">
        <div className="eyebrow hero-eyebrow"><span className="eyebrow-line"/> AN INTERACTIVE COMPUTATIONAL UNIVERSE <span className="eyebrow-index">EST. 2026</span></div>
        <h1>Beyond the<br/>boundaries of<br/><em>intelligence.</em></h1>
        <p className="hero-description">A space to observe computation, explore artificial intelligence and experience the mathematics behind a machine that learns.</p>
        <div className="hero-actions"><button className="primary-cta" onClick={() => setView('intelligence')}><span>ENTER REAL INTELLIGENCE</span><ArrowDownRight size={17}/></button><button className="text-cta" onClick={() => setView('universe')}>DISCOVER THE UNIVERSE <ArrowRight size={15}/></button></div>
        <div className="hero-footnote"><span className="footnote-symbol">↳</span> TWO WORLDS. TWO SYSTEMS. ONE EXPERIMENT.</div>
      </div>
      <div className="hero-orbit-wrap"><div className="orbit-ring ring-a"/><div className="orbit-ring ring-b"/><div className="orbit-ring ring-c"/><div className="core-sphere"><div className="core-inner"/><div className="core-filament filament-one"/><div className="core-filament filament-two"/><div className="core-filament filament-three"/></div><div className="orbit-node node-a"/><div className="orbit-node node-b"/><div className="orbit-node node-c"/><div className="orbit-label label-top"><span>FIG 001</span> / NEURAL MATTER</div><div className="orbit-label label-bottom"><span>LIVE</span> FIELD VISUALIZATION</div><div className="crosshair crosshair-one"/><div className="crosshair crosshair-two"/></div>
      <div className="hero-side-index"><span>FIELD NOTE 001</span><i/><span>0.01 / 01.00</span></div>
    </section>

    <section className="worlds-section" id="worlds"><div className="section-heading"><div><span className="eyebrow">CHOOSE YOUR REALITY</span><h2>Two ways to <em>explore.</em></h2></div><span className="section-side-note">SELECT A WORLD TO BEGIN <ArrowDownRight size={15}/></span></div>
      <div className="world-cards">
        <button className="world-card world-card-a" onClick={() => setView('intelligence')}><div className="card-index">01 <span>/ REAL INTELLIGENCE</span></div><div className="card-art"><div className="mini-network"><span/><span/><span/><span/><span/><span/><span/><span/><i/><i/><i/><i/></div><div className="card-grid-lines"/></div><div className="card-bottom"><div><h3>Understand<br/><em>how it thinks.</em></h3><p>Explore real neural computation, layer by layer.</p></div><span className="card-arrow"><ArrowDownRight size={22}/></span></div><div className="card-tags"><span>LIVE TRAINING</span><span>3D INSPECTION</span><span>ACTUAL MODEL</span></div></button>
        <button className="world-card world-card-b" onClick={() => setView('universe')}><div className="card-index">02 <span>/ ARTIFICIAL UNIVERSE</span></div><div className="card-art"><div className="abstract-orb"><div/><div/><div/><i/><i/><i/></div><div className="card-grid-lines"/></div><div className="card-bottom"><div><h3>Explore<br/><em>the impossible.</em></h3><p>Enter a world of procedural form and digital matter.</p></div><span className="card-arrow"><ArrowDownRight size={22}/></span></div><div className="card-tags"><span>GENERATIVE ART</span><span>GPU PARTICLES</span><span>IN DEVELOPMENT</span></div></button>
      </div>
    </section>

    <section className="principles-strip"><div><Layers3 size={17}/><span>COMPUTATION AS LANDSCAPE</span></div><div><AudioWaveform size={17}/><span>FORM THROUGH MOTION</span></div><div><ShieldCheck size={17}/><span>REAL DATA. HONEST VISUALS.</span></div><div><Sparkles size={17}/><span>EXPERIMENT WITHOUT EDGES</span></div></section>
    <footer className="site-footer"><span>NEURALVERSE / INDEPENDENT COMPUTATIONAL WORLDS</span><span>DESIGNED TO BE EXPLORED <b>↗</b></span><a href="https://github.com/Rajarshi-labs/NEURALVERSE" target="_blank" rel="noreferrer"><Github size={14}/> SOURCE REPOSITORY</a></footer>

    {showAbout && <div className="modal-backdrop" role="presentation" onClick={() => setShowAbout(false)}><section className="about-modal" role="dialog" aria-modal="true" aria-labelledby="about-title" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setShowAbout(false)} aria-label="Close"><X size={18}/></button><span className="eyebrow">ABOUT THE PROJECT / 001</span><h2 id="about-title">Not a dashboard.<br/><em>A place to explore.</em></h2><p>NEURALVERSE is an independent experiment in making computation spatial, tangible and explorable. Real Intelligence visualizes a working neural network. Artificial Universe will be a separate generative simulation environment.</p><div className="modal-meta"><span>CREATOR / RAJARSHI DEKA</span><span>BUILD / 0.1.0</span><span>LICENSE / MIT</span></div></section></div>}
  </main>;
}