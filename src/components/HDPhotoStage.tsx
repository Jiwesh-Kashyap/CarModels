import React, { useEffect, useState } from 'react';
import { Camera, Move, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import {
  CameraMode,
  CarColorOption,
  CarHotspot,
  CarModel,
  StudioLightingPreset,
} from '../types/car';

interface HDPhotoStageProps {
  car: CarModel;
  selectedColor: CarColorOption;
  ambientHex: string;
  cameraMode: CameraMode;
  lightingPreset: StudioLightingPreset;
  activeHotspot: CarHotspot | null;
  onSelectHotspot: (hotspot: CarHotspot | null) => void;
  onTransitionStateChange?: (isTransitioning: boolean) => void;
}

export const HDPhotoStage: React.FC<HDPhotoStageProps> = ({
  car,
  selectedColor,
  ambientHex,
  cameraMode,
  lightingPreset,
  activeHotspot,
  onSelectHotspot,
  onTransitionStateChange,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [zoomed, setZoomed] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const [warping, setWarping] = useState(false);

  // Cinematic zoom-warp transition when switching modes
  useEffect(() => {
    setPan({ x: 0, y: 0 });
    setZoomed(false);
    setWarping(true);
    onTransitionStateChange?.(true);
    const t = setTimeout(() => {
      setWarping(false);
      onTransitionStateChange?.(false);
    }, 680);
    return () => clearTimeout(t);
  }, [cameraMode, car.id]);

  const extUrl = car.photoConfig?.exteriorUrl || '';
  const intUrl = car.photoConfig?.interiorUrl || '';

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: -ny * 4.5, y: nx * 5.5 });

    if (isDragging && cameraMode === 'interior') {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      setDragStart({ x: e.clientX, y: e.clientY });
      setPan((prev) => ({
        x: Math.max(-160, Math.min(160, prev.x + dx)),
        y: Math.max(-90, Math.min(90, prev.y + dy)),
      }));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cameraMode !== 'interior') return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const activeHotspots =
    cameraMode === 'interior' ? car.interiorHotspots : car.exteriorHotspots;

  const glowColor = cameraMode === 'interior' ? ambientHex : selectedColor.hex;

  const filterTone =
    lightingPreset === 'night'
      ? 'brightness(0.78) contrast(1.14) saturate(1.1)'
      : lightingPreset === 'sunset'
      ? 'sepia(0.14) saturate(1.18) brightness(0.95)'
      : 'brightness(1.0) contrast(1.04)';

  return (
    <div
      className="hd-stage-wrap"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        setIsDragging(false);
        setTilt({ x: 0, y: 0 });
      }}
    >
      {/* Dynamic Studio Ambient Backdrop */}
      <div
        className="hd-ambient-backdrop"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${glowColor}33 0%, rgba(10,14,22,0.92) 62%, #05070b 100%)`,
        }}
      />

      {/* Split-View Cutaway Mode */}
      {cameraMode === 'top-cutaway' ? (
        <div className="hd-split-frame">
          <div className="hd-split-base">
            <img
              src={intUrl}
              alt={`${car.brand} ${car.model} Interior`}
              style={{ filter: filterTone }}
            />
            <span className="hd-split-tag right">
              <Sparkles size={12} /> Interior Cabin
            </span>
          </div>

          <div
            className="hd-split-overlay"
            style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
          >
            <img
              src={extUrl}
              alt={`${car.brand} ${car.model} Exterior`}
              style={{ filter: filterTone }}
            />
            <span className="hd-split-tag left">
              <Camera size={12} /> Exterior Studio
            </span>
          </div>

          <div
            className="hd-split-divider"
            style={{ left: `${splitPercent}%` }}
          />
          <input
            type="range"
            min={10}
            max={90}
            value={splitPercent}
            onChange={(e) => setSplitPercent(Number(e.target.value))}
            className="hd-split-slider"
            aria-label="Compare exterior and interior"
          />
        </div>
      ) : (
        /* Cinematic 3D-Tilt Exterior <-> Interior Crossfade Stage */
        <div
          className={`hd-hero-frame ${warping ? 'is-warping' : ''} ${
            cameraMode === 'interior' ? 'is-interior' : 'is-exterior'
          }`}
          style={{
            transform:
              cameraMode === 'exterior'
                ? `perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`
                : 'none',
          }}
        >
          {/* Exterior Layer */}
          <img
            src={extUrl}
            alt={`${car.brand} ${car.model} Exterior`}
            className={`hd-layer-img ext ${
              cameraMode === 'exterior' ? 'is-visible' : 'is-exiting'
            }`}
            style={{ filter: filterTone }}
            draggable={false}
          />

          {/* Interior Layer with Pan & Zoom */}
          <img
            src={intUrl}
            alt={`${car.brand} ${car.model} Interior`}
            className={`hd-layer-img int ${
              cameraMode === 'interior' ? 'is-visible' : 'is-hidden'
            }`}
            style={{
              filter: filterTone,
              transform:
                cameraMode === 'interior'
                  ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomed ? 1.42 : 1.12})`
                  : 'scale(1.18)',
              cursor: isDragging ? 'grabbing' : 'grab',
            }}
            draggable={false}
          />

          {/* Subtle Studio Vignette & Ambient Edge Glow */}
          <div
            className="hd-frame-vignette"
            style={{
              boxShadow: `inset 0 0 90px rgba(4, 6, 12, 0.78), 0 30px 90px ${glowColor}22`,
            }}
          />

          {/* Projected Photo Hotspots */}
          <div className="hd-hotspot-layer">
            {activeHotspots.map((hs) => {
              const pos = hs.photoPosition || [50, 50];
              const isSelected = activeHotspot?.id === hs.id;
              return (
                <button
                  key={hs.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectHotspot(isSelected ? null : hs);
                  }}
                  className={`hotspot-pin ${isSelected ? 'is-active' : ''}`}
                  style={{
                    left: `${pos[0]}%`,
                    top: `${pos[1]}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                >
                  <span className="hotspot-pulse" />
                  <span className="hotspot-dot" />
                  <span className="hotspot-tag">{hs.title}</span>
                </button>
              );
            })}
          </div>

          {/* Caption & Interior Zoom Controls */}
          <div className="hd-stage-hud">
            <span className="hd-badge">
              <Camera size={12} />
              <span>
                {cameraMode === 'interior'
                  ? car.photoConfig?.interiorCaption || 'HD Cabin View'
                  : 'HD Exterior Showcase (No .GLB Available)'}
              </span>
            </span>

            {cameraMode === 'interior' && (
              <div className="hd-zoom-controls">
                <span className="hd-drag-hint">
                  <Move size={11} /> Drag to pan
                </span>
                <button
                  type="button"
                  className="hd-zoom-btn"
                  onClick={() => setZoomed((z) => !z)}
                  title={zoomed ? 'Zoom Out' : 'Zoom In'}
                >
                  {zoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
