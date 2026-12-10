import { useCallback, useEffect, useRef, useState } from 'react';
import { INSPECTABLES, ZONE_LABELS, type ZoneId } from './data/blueprintData';
import { WalkthroughEngine } from './scene/WalkthroughEngine';
import { WalkthroughHud } from './components/WalkthroughHud';
import { ReadingDrawer } from './components/ReadingDrawer';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WalkthroughEngine | null>(null);

  const [activeZone, setActiveZone] = useState<ZoneId>('threshold');
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5);
  const [precessionDeg, setPrecessionDeg] = useState<number>(111.3);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [selectedInspectId, setSelectedInspectId] = useState<string | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<{
    id: string;
    title: string;
    kicker: string;
  } | null>(null);
  const [chimeFeedback, setChimeFeedback] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const chimeTimerRef = useRef<number | null>(null);

  // Mount Three.js WalkthroughEngine once inside an isolated DOM container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new WalkthroughEngine(container, {
        onZoneChange: (zone) => setActiveZone(zone),
        onHoverChange: (info) => setHoveredInfo(info),
        onSelectInspectable: (id) => {
          if (document.pointerLockElement) {
            document.exitPointerLock();
          }
          setSelectedInspectId(id);
        },
        onPointerLockChange: (locked) => setIsPointerLocked(locked),
        onPrecessionUpdate: (deg) => setPrecessionDeg(deg),
        onContextLost: (lost) => setContextLost(lost),
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'WebGL could not be initialized on this display.',
      );
    }

    return () => {
      if (chimeTimerRef.current !== null) {
        window.clearTimeout(chimeTimerRef.current);
      }
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard shortcuts: H toggles Zen/Cinema Mode, Escape closes reading drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH') {
        setZenMode((prev) => !prev);
      } else if (e.code === 'Escape') {
        setSelectedInspectId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectTourStop = useCallback((stopId: ZoneId) => {
    setSelectedInspectId(null);
    engineRef.current?.goToTourStop(stopId);
  }, []);

  const handleTimeChange = useCallback((hours: number) => {
    setTimeOfDay(hours);
    engineRef.current?.setTimeOfDay(hours);
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setAudioEnabled(next);
      return next;
    });
  }, []);

  const handleTriggerChime = useCallback(() => {
    engineRef.current?.triggerChime();
    const zoneLabel = ZONE_LABELS[activeZone];
    setChimeFeedback(`Resonant chime · ${zoneLabel.name} (${zoneLabel.acoustics})`);
    if (chimeTimerRef.current !== null) {
      window.clearTimeout(chimeTimerRef.current);
    }
    chimeTimerRef.current = window.setTimeout(() => {
      setChimeFeedback(null);
    }, 3400);
  }, [activeZone]);

  const handleTogglePointerLock = useCallback(() => {
    setSelectedInspectId(null);
    engineRef.current?.requestPointerLock();
  }, []);

  const handleOpenLibraryIndex = useCallback(() => {
    setSelectedInspectId((prev) => (prev ? null : 'lib-cosmology'));
  }, []);

  const selectedItem = selectedInspectId
    ? INSPECTABLES.find((entry) => entry.id === selectedInspectId) ?? null
    : null;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#141210]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Graceful Fallback if WebGL is Unavailable or Context Lost */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#181613] p-8 text-center">
          <div className="max-w-md space-y-3">
            <h1 className="font-display text-3xl text-[#f5efe6]">The Contemplative Commons</h1>
            <p className="text-sm text-[#c6bcb0] leading-relaxed">
              {webglError
                ? `The 3D walkthrough requires WebGL support (${webglError}).`
                : 'The 3D graphics context paused briefly. Restoring the rotunda view...'}
            </p>
          </div>
        </div>
      )}

      {/* Semantic HUD Overlay */}
      {!webglError && (
        <WalkthroughHud
          activeZone={activeZone}
          timeOfDay={timeOfDay}
          precessionDeg={precessionDeg}
          audioEnabled={audioEnabled}
          isPointerLocked={isPointerLocked}
          zenMode={zenMode}
          hoveredInfo={selectedItem ? null : hoveredInfo}
          chimeFeedback={chimeFeedback}
          onSelectTourStop={handleSelectTourStop}
          onTimeChange={handleTimeChange}
          onToggleAudio={handleToggleAudio}
          onTriggerChime={handleTriggerChime}
          onTogglePointerLock={handleTogglePointerLock}
          onToggleZenMode={() => setZenMode((prev) => !prev)}
          onOpenLibraryIndex={handleOpenLibraryIndex}
        />
      )}

      {/* Living Library & Architectural Note Reading Drawer */}
      {selectedItem && (
        <ReadingDrawer
          item={selectedItem}
          onClose={() => setSelectedInspectId(null)}
          onSelectItem={(id) => setSelectedInspectId(id)}
        />
      )}
    </main>
  );
}
