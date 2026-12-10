import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TOUR_STOPS, ZONE_LABELS, type ZoneId } from '../data/blueprintData';

interface WalkthroughHudProps {
  activeZone: ZoneId;
  timeOfDay: number;
  precessionDeg: number;
  audioEnabled: boolean;
  isPointerLocked: boolean;
  zenMode: boolean;
  hoveredInfo: { id: string; title: string; kicker: string } | null;
  chimeFeedback: string | null;
  onSelectTourStop: (id: ZoneId) => void;
  onTimeChange: (hours: number) => void;
  onToggleAudio: () => void;
  onTriggerChime: () => void;
  onTogglePointerLock: () => void;
  onToggleZenMode: () => void;
  onOpenLibraryIndex: () => void;
}

function formatSolarClock(hours: number): string {
  const wrapped = ((hours % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.floor((wrapped - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getTimeLabel(hours: number): string {
  if (hours < 5.2 || hours >= 20.5) return 'Starlight';
  if (hours < 7.5) return 'Dawn';
  if (hours < 11.5) return 'Morning';
  if (hours < 15.8) return 'Midday';
  if (hours < 18.8) return 'Golden Hour';
  return 'Twilight';
}

const SOLAR_PRESETS = [
  { label: 'Dawn', hours: 6.3 },
  { label: 'Noon', hours: 12.4 },
  { label: 'Golden', hours: 17.6 },
  { label: 'Night', hours: 22.4 },
] as const;

export function WalkthroughHud({
  activeZone,
  timeOfDay,
  precessionDeg,
  audioEnabled,
  isPointerLocked,
  zenMode,
  hoveredInfo,
  chimeFeedback,
  onSelectTourStop,
  onTimeChange,
  onToggleAudio,
  onTriggerChime,
  onTogglePointerLock,
  onToggleZenMode,
  onOpenLibraryIndex,
}: WalkthroughHudProps) {
  const zoneMeta = ZONE_LABELS[activeZone];

  return (
    <div className="fixed inset-0 pointer-events-none z-20">
      {/* Minimal Top-Left Architectural Title & Unboxed Zone Metadata */}
      <header
        className={`fixed top-5 left-6 transition-opacity duration-300 ${
          zenMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <h1 className="font-display text-2xl sm:text-[26px] font-medium tracking-tight text-[#f5efe6] drop-shadow-[0_1px_10px_rgba(0,0,0,0.65)] whitespace-nowrap">
          The Contemplative Commons
        </h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#e0d7ca] drop-shadow-[0_1px_8px_rgba(0,0,0,0.75)]">
          <span className="font-medium text-[#f5efe6]">{zoneMeta.name}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#cfc5b7]">{zoneMeta.acoustics}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[#d4af6a]">
            Pendulum {precessionDeg.toFixed(1)}°
          </span>
        </div>
      </header>

      {/* Subtle Center Aim Reticle (Visible only during Pointer Lock FPS walking) */}
      {isPointerLocked && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div
            className={`w-2.5 h-2.5 rounded-full border transition-transform duration-150 ${
              hoveredInfo
                ? 'scale-150 border-[#d4af6a] bg-[#d4af6a]/30'
                : 'border-[#f5efe6]/60 bg-transparent'
            }`}
          />
        </div>
      )}

      {/* Contextual Hover Cue just above the Bottom Control Dock */}
      {hoveredInfo && !zenMode && (
        <div className="fixed left-1/2 bottom-[148px] -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#161412]/90 border border-[#d4af6a]/35 text-xs text-[#f5efe6] whitespace-nowrap">
          <span className="text-[#d4af6a] font-medium">{hoveredInfo.title}</span>
          <span className="mx-2 text-[#b7ada0]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#c6bcb0]">
            {isPointerLocked ? 'Click or press E to read' : 'Click marker to inspect'}
          </span>
        </div>
      )}

      {/* Subtle Acoustic Chime Decay Feedback */}
      {chimeFeedback && !zenMode && !hoveredInfo && (
        <div className="fixed left-1/2 bottom-[148px] -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#161412]/90 border border-[#ebe2d4]/15 text-xs text-[#e5dccf] whitespace-nowrap">
          {chimeFeedback}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Left/Right Side Occlusion) */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 bottom-4 w-[min(940px,94vw)] flex flex-col items-center transition-transform duration-300 ease-out pointer-events-auto ${
          zenMode ? 'translate-y-[calc(100%-28px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand Handle (Zen / Cinema Mode) */}
        <button
          type="button"
          onClick={onToggleZenMode}
          className="mb-1.5 px-3.5 py-1 rounded-t-lg rounded-b-md bg-[#161412]/90 border border-[#ebe2d4]/14 text-[11px] font-medium text-[#cfc5b7] hover:text-[#f5efe6] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d4af6a]"
        >
          {zenMode ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls (H)</span>
            </>
          )}
        </button>

        {/* Main Horizontal Solid/Translucent Dock (No backdrop-filter over WebGL) */}
        <div className="w-full rounded-xl bg-[#161412]/92 border border-[#ebe2d4]/14 shadow-2xl px-4 py-3 space-y-2.5">
          {/* Row 1: Guided Architectural Viewpoints + Living Library & FPS Controls */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <nav
              aria-label="Guided architectural viewpoints"
              className="flex items-center gap-1 overflow-x-auto max-w-full"
            >
              {TOUR_STOPS.map((stop) => {
                const isActive = activeZone === stop.id;
                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => onSelectTourStop(stop.id)}
                    className={`px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d4af6a] ${
                      isActive
                        ? 'bg-[#d4af6a] text-[#141210] font-semibold'
                        : 'text-[#d4cbc0] hover:text-[#f5efe6] hover:bg-[#ebe2d4]/10 font-medium'
                    }`}
                  >
                    {stop.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenLibraryIndex}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md text-[#e5dccf] hover:text-[#f5efe6] bg-[#ebe2d4]/8 hover:bg-[#ebe2d4]/15 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#d4af6a]" />
                <span>Living Canon</span>
              </button>

              <button
                type="button"
                onClick={onTogglePointerLock}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isPointerLocked
                    ? 'bg-[#d4af6a]/20 text-[#f5efe6] border border-[#d4af6a]/40'
                    : 'text-[#cfc5b7] hover:text-[#f5efe6] bg-[#ebe2d4]/8 hover:bg-[#ebe2d4]/15'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{isPointerLocked ? 'Exit Mouse Lock' : 'Mouse Look'}</span>
              </button>
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="h-px bg-[#ebe2d4]/10" />

          {/* Row 2: Solar Time-of-Day Scrubber, Acoustics & Quiet Walk Hint */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            {/* Daylight / Sky Scrubber */}
            <div className="flex items-center gap-3 flex-1 min-w-[260px]">
              <Sun className="w-4 h-4 text-[#d4af6a] shrink-0" />
              <div className="flex items-center gap-2 shrink-0 text-xs">
                <span className="font-mono-tabular text-[#f5efe6] font-medium">
                  {formatSolarClock(timeOfDay)}
                </span>
                <span className="text-[#b7ada0]">{getTimeLabel(timeOfDay)}</span>
              </div>

              <input
                type="range"
                min={0}
                max={24}
                step={0.05}
                value={timeOfDay}
                aria-label="Time of day"
                onChange={(e) => onTimeChange(parseFloat(e.target.value))}
                className="solar-slider flex-1 min-w-[110px]"
              />

              <div className="hidden sm:flex items-center gap-1 shrink-0">
                {SOLAR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onTimeChange(preset.hours)}
                    className="px-2 py-1 text-[11px] rounded text-[#b7ada0] hover:text-[#f5efe6] hover:bg-[#ebe2d4]/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Spatial Audio & Chime Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleAudio}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  audioEnabled
                    ? 'bg-[#d4af6a]/20 text-[#f5efe6] border border-[#d4af6a]/40'
                    : 'text-[#cfc5b7] hover:text-[#f5efe6] bg-[#ebe2d4]/8 hover:bg-[#ebe2d4]/15'
                }`}
              >
                {audioEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#d4af6a]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{audioEnabled ? 'Acoustics On' : 'Acoustics'}</span>
              </button>

              <button
                type="button"
                onClick={onTriggerChime}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md text-[#e5dccf] hover:text-[#f5efe6] bg-[#ebe2d4]/8 hover:bg-[#ebe2d4]/15 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5 text-[#d4af6a]" />
                <span>Sound Chime</span>
              </button>
            </div>
          </div>

          {/* Compact Navigation Cue Line */}
          <div className="hidden md:flex items-center justify-between text-[11px] text-[#9b9184] pt-0.5">
            <span>Walk with WASD or Arrow keys · Drag viewport to look around · Shift to walk briskly</span>
            <span>Click brass markers to inspect Living Library shelves & architectural notes</span>
          </div>
        </div>
      </div>
    </div>
  );
}
