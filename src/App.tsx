import React, { useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Box,
  Camera,
  Car,
  Compass,
  DoorOpen,
  Eye,
  Gauge,
  Layers,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Upload,
  X,
} from 'lucide-react';
import { INDIAN_CARS, formatIndianPrice } from './data/cars';
import {
  BodyType,
  CameraMode,
  CarColorOption,
  CarHotspot,
  CarModel,
  FuelType,
  MediaMode,
  StudioLightingPreset,
} from './types/car';
import { ShowroomCanvas } from './components/ShowroomCanvas';
import { HDPhotoStage } from './components/HDPhotoStage';
import { PriceFilterPanel, SortOrder } from './components/PriceFilterPanel';

const AMBIENT_COLORS = [
  { name: 'Cyber Cyan', hex: '#22d3ee' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Track Crimson', hex: '#ef4444' },
  { name: 'Royal Violet', hex: '#a855f7' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Arctic White', hex: '#e2e8f0' },
];

export function App() {
  const [selectedCar, setSelectedCar] = useState<CarModel>(INDIAN_CARS[0]); // Mercedes-AMG SL 63 (real .glb)
  const [selectedColor, setSelectedColor] = useState<CarColorOption>(
    INDIAN_CARS[0].colors[0]
  );
  const [ambientHex, setAmbientHex] = useState<string>(
    INDIAN_CARS[0].interior.ambientDefaultHex
  );

  // Camera & Stage Controls
  const [cameraMode, setCameraMode] = useState<CameraMode>('exterior');
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [lightingPreset, setLightingPreset] =
    useState<StudioLightingPreset>('showroom');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<CarHotspot | null>(null);

  // Panels
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  // India Price & Spec Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [minPriceLakhs, setMinPriceLakhs] = useState(5);
  const [maxPriceLakhs, setMaxPriceLakhs] = useState(420);
  const [selectedBody, setSelectedBody] = useState<BodyType | 'All'>('All');
  const [selectedFuel, setSelectedFuel] = useState<FuelType | 'All'>('All');
  const [selectedMedia, setSelectedMedia] = useState<MediaMode | 'All'>('All');
  const [sortOrder, setSortOrder] = useState<SortOrder>('price-asc');
  const [showOnRoad, setShowOnRoad] = useState(false);

  // Optional Custom .GLB Viewer
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const matchesSearchTerm = (car: CarModel, q: string) => {
    if (!q) return true;
    return (
      car.brand.toLowerCase().includes(q) ||
      car.model.toLowerCase().includes(q) ||
      car.variant.toLowerCase().includes(q) ||
      car.tagline.toLowerCase().includes(q) ||
      car.bodyType.toLowerCase().includes(q) ||
      car.fuelType.toLowerCase().includes(q)
    );
  };

  const filteredCars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = INDIAN_CARS.filter((car) => {
      const effectivePrice = showOnRoad
        ? car.exShowroomLakhs * car.onRoadFactor
        : car.exShowroomLakhs;
      const effectiveMax = showOnRoad
        ? car.maxExShowroomLakhs * car.onRoadFactor
        : car.maxExShowroomLakhs;

      const matchesPrice =
        effectivePrice <= maxPriceLakhs && effectiveMax >= minPriceLakhs;
      const matchesBody =
        selectedBody === 'All' || car.bodyType === selectedBody;
      const matchesFuel =
        selectedFuel === 'All' || car.fuelType === selectedFuel;
      const matchesMedia =
        selectedMedia === 'All' || car.mediaMode === selectedMedia;

      return (
        matchesPrice &&
        matchesBody &&
        matchesFuel &&
        matchesMedia &&
        matchesSearchTerm(car, q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'price-asc') {
        return a.exShowroomLakhs - b.exShowroomLakhs;
      }
      if (sortOrder === 'price-desc') {
        return b.exShowroomLakhs - a.exShowroomLakhs;
      }
      const pA = parseInt(a.specs.power, 10) || 0;
      const pB = parseInt(b.specs.power, 10) || 0;
      return pB - pA;
    });
  }, [
    searchQuery,
    minPriceLakhs,
    maxPriceLakhs,
    selectedBody,
    selectedFuel,
    selectedMedia,
    sortOrder,
    showOnRoad,
  ]);

  const handleSelectCar = (car: CarModel) => {
    setSelectedCar(car);
    setSelectedColor(car.colors[0]);
    setAmbientHex(car.interior.ambientDefaultHex);
    setActiveHotspot(null);
    setDoorsOpen(false);
    if (customGlbUrl) {
      URL.revokeObjectURL(customGlbUrl);
      setCustomGlbUrl(null);
      setCustomGlbName(null);
    }
  };

  const handleSearchSubmit = () => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    if (filteredCars.length > 0) {
      if (!filteredCars.some((c) => c.id === selectedCar.id)) {
        handleSelectCar(filteredCars[0]);
      }
      return;
    }

    // If current price/body/fuel/media filters hid the searched car, widen filters automatically
    const globalMatches = INDIAN_CARS.filter((c) => matchesSearchTerm(c, q));
    if (globalMatches.length > 0) {
      setMinPriceLakhs(5);
      setMaxPriceLakhs(420);
      setSelectedBody('All');
      setSelectedFuel('All');
      setSelectedMedia('All');
      handleSelectCar(globalMatches[0]);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setMinPriceLakhs(5);
    setMaxPriceLakhs(420);
    setSelectedBody('All');
    setSelectedFuel('All');
    setSelectedMedia('All');
    setSortOrder('price-asc');
  };

  const handleModeChange = (mode: CameraMode) => {
    setActiveHotspot(null);
    setCameraMode(mode);
  };

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customGlbUrl) URL.revokeObjectURL(customGlbUrl);
    const url = URL.createObjectURL(file);
    setCustomGlbUrl(url);
    setCustomGlbName(file.name);
    setCameraMode('exterior');
  };

  const clearCustomGlb = () => {
    if (customGlbUrl) URL.revokeObjectURL(customGlbUrl);
    setCustomGlbUrl(null);
    setCustomGlbName(null);
  };

  const is3DActive = selectedCar.mediaMode === 'glb' || Boolean(customGlbUrl);
  const hasDoors = Boolean(selectedCar.glbConfig?.doorNodeNames) && !customGlbUrl;

  const displayStartPrice = showOnRoad
    ? selectedCar.exShowroomLakhs * selectedCar.onRoadFactor
    : selectedCar.exShowroomLakhs;
  const displayMaxPrice = showOnRoad
    ? selectedCar.maxExShowroomLakhs * selectedCar.onRoadFactor
    : selectedCar.maxExShowroomLakhs;

  return (
    <div className="app-shell">
      {/* Main Viewport: Real .GLB 3D Showroom or Interactive HD Photo Stage */}
      {is3DActive ? (
        <ShowroomCanvas
          car={selectedCar}
          selectedColor={selectedColor}
          ambientHex={ambientHex}
          cameraMode={cameraMode}
          doorsOpen={doorsOpen}
          autoRotate={autoRotate}
          lightingPreset={lightingPreset}
          activeHotspot={activeHotspot}
          customGlbUrl={customGlbUrl}
          onSelectHotspot={setActiveHotspot}
          onTransitionStateChange={setIsTransitioning}
        />
      ) : (
        <HDPhotoStage
          car={selectedCar}
          selectedColor={selectedColor}
          ambientHex={ambientHex}
          cameraMode={cameraMode}
          lightingPreset={lightingPreset}
          activeHotspot={activeHotspot}
          onSelectHotspot={setActiveHotspot}
          onTransitionStateChange={setIsTransitioning}
        />
      )}

      {/* Top Glass Header */}
      <header className="top-bar">
        <div className="top-bar-left">
          <button
            type="button"
            className="glass-icon-btn"
            onClick={() => setLeftOpen((v) => !v)}
            title={leftOpen ? 'Hide Price Filters' : 'Show Price Filters'}
          >
            {leftOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}
          </button>

          <div className="brand-lockup">
            <span className="brand-kicker">ATELIER INDIA</span>
            <h1 className="brand-heading">3D &amp; HD Automotive Showroom</h1>
          </div>
        </div>

        <div className="top-bar-center">
          <span className="pill-badge">
            {is3DActive ? <Box size={13} /> : <Camera size={13} />}
            <span>
              {is3DActive ? 'Real 3D .GLB Model' : 'HD Exterior & Cabin Showcase'}
            </span>
          </span>
          <span className="pill-badge subtle">
            <Compass size={13} />
            <span>
              {filteredCars.length} / {INDIAN_CARS.length} Cars
            </span>
          </span>
        </div>

        <div className="top-bar-right">
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            onChange={handleGlbUpload}
            style={{ display: 'none' }}
          />
          {customGlbName ? (
            <button
              type="button"
              className="glass-pill-btn active"
              onClick={clearCustomGlb}
              title="Unload custom 3D model"
            >
              <span>{customGlbName}</span>
              <X size={13} />
            </button>
          ) : (
            <button
              type="button"
              className="glass-pill-btn"
              onClick={() => fileInputRef.current?.click()}
              title="Load your own .glb / .gltf car model onto the turntable"
            >
              <Upload size={13} />
              <span>Load .GLB</span>
            </button>
          )}

          <button
            type="button"
            className="glass-icon-btn"
            onClick={() => setRightOpen((v) => !v)}
            title={rightOpen ? 'Hide Configurator' : 'Show Configurator'}
          >
            {rightOpen ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
          </button>
        </div>
      </header>

      {/* Left Price & Spec Filter Panel */}
      <PriceFilterPanel
        isOpen={leftOpen}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        minPriceLakhs={minPriceLakhs}
        onMinPriceChange={setMinPriceLakhs}
        maxPriceLakhs={maxPriceLakhs}
        onMaxPriceChange={setMaxPriceLakhs}
        selectedBody={selectedBody}
        onBodyChange={setSelectedBody}
        selectedFuel={selectedFuel}
        onFuelChange={setSelectedFuel}
        selectedMedia={selectedMedia}
        onMediaChange={setSelectedMedia}
        sortOrder={sortOrder}
        onSortChange={setSortOrder}
        showOnRoad={showOnRoad}
        onToggleOnRoad={() => setShowOnRoad((v) => !v)}
        filteredCars={filteredCars}
        selectedCarId={selectedCar.id}
        onSelectCar={handleSelectCar}
        onResetFilters={handleResetFilters}
      />

      {/* Right Configurator & Spec Sheet */}
      <aside className={`glass-panel right-panel ${rightOpen ? 'is-open' : 'is-collapsed'}`}>
        <div className="spec-header">
          <div className="spec-badges">
            <span className="body-pill">{selectedCar.bodyType}</span>
            <span className={`fuel-badge fuel-${selectedCar.fuelType.toLowerCase()}`}>
              {selectedCar.fuelType}
            </span>
            <span
              className={`media-badge ${
                is3DActive ? 'is-glb' : 'is-hd'
              }`}
            >
              {is3DActive ? '3D .GLB' : 'HD Photos'}
            </span>
          </div>
          <p className="spec-brand">{selectedCar.brand}</p>
          <h2 className="spec-model">{selectedCar.model}</h2>
          <p className="spec-variant">{selectedCar.variant}</p>
          <p className="spec-tagline">{selectedCar.tagline}</p>

          <div className="spec-price-box">
            <div>
              <span className="muted-label">
                {showOnRoad ? 'Est. On-Road Price' : 'Ex-Showroom India'}
              </span>
              <div className="spec-price-val">
                {formatIndianPrice(displayStartPrice)}
                {displayMaxPrice > displayStartPrice + 0.5 && (
                  <span className="spec-price-max">
                    {' '}
                    – {formatIndianPrice(displayMaxPrice)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Exterior Paint Swatches */}
        <div className="config-block">
          <div className="config-label-row">
            <span className="muted-label">
              <Palette size={12} style={{ display: 'inline', marginRight: 5 }} />
              {is3DActive ? 'Exterior Paint (Live 3D)' : 'Signature Paint Palette'}
            </span>
            <span className="config-selected-name">{selectedColor.name}</span>
          </div>
          <div className="swatch-row">
            {selectedCar.colors.map((col) => {
              const active = col.name === selectedColor.name;
              return (
                <button
                  key={col.name}
                  type="button"
                  onClick={() => setSelectedColor(col)}
                  className={`paint-swatch ${active ? 'is-active' : ''}`}
                  title={col.name}
                  style={{ backgroundColor: col.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Interior Cabin Ambient Lighting */}
        <div className="config-block">
          <div className="config-label-row">
            <span className="muted-label">
              <Sparkles size={12} style={{ display: 'inline', marginRight: 5 }} />
              Cabin Ambient Glow
            </span>
            <span className="config-selected-name">{selectedCar.interior.themeName}</span>
          </div>
          <div className="swatch-row">
            {AMBIENT_COLORS.map((amb) => {
              const active = amb.hex.toLowerCase() === ambientHex.toLowerCase();
              return (
                <button
                  key={amb.hex}
                  type="button"
                  onClick={() => setAmbientHex(amb.hex)}
                  className={`ambient-swatch ${active ? 'is-active' : ''}`}
                  title={amb.name}
                  style={{
                    backgroundColor: amb.hex,
                    boxShadow: active ? `0 0 14px ${amb.hex}` : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Key Performance Specs */}
        <div className="config-block">
          <span className="muted-label">
            <Gauge size={12} style={{ display: 'inline', marginRight: 5 }} />
            Engineering &amp; Specs
          </span>
          <div className="spec-grid">
            <div className="spec-cell">
              <span>Power</span>
              <strong>{selectedCar.specs.power}</strong>
            </div>
            <div className="spec-cell">
              <span>Torque</span>
              <strong>{selectedCar.specs.torque}</strong>
            </div>
            <div className="spec-cell">
              <span>0–100 km/h</span>
              <strong>{selectedCar.specs.zeroToHundred}</strong>
            </div>
            <div className="spec-cell">
              <span>{selectedCar.fuelType === 'EV' ? 'Range' : 'Mileage'}</span>
              <strong>{selectedCar.specs.rangeOrMileage}</strong>
            </div>
            <div className="spec-cell">
              <span>Clearance</span>
              <strong>{selectedCar.specs.groundClearanceMm} mm</strong>
            </div>
            <div className="spec-cell">
              <span>Boot Space</span>
              <strong>{selectedCar.specs.bootLitres} L</strong>
            </div>
          </div>

          <div className="safety-strip">
            <ShieldCheck size={14} />
            <span>{selectedCar.specs.safety}</span>
          </div>
        </div>

        {/* Cabin Highlights */}
        <div className="config-block">
          <span className="muted-label">Interior Experience</span>
          <p className="infotainment-caption">
            {selectedCar.interior.infotainmentTitle}
          </p>
          <div className="highlight-tags">
            {selectedCar.interior.highlights.map((item) => (
              <span key={item} className="highlight-tag">
                {item}
              </span>
            ))}
          </div>
        </div>
      </aside>

      {/* Transition Toast */}
      {isTransitioning && (
        <div className="transition-toast">
          <span className="pulse-dot" />
          <span>
            {cameraMode === 'interior'
              ? is3DActive
                ? 'Gliding Into 3D Cabin Cockpit…'
                : 'Warping Into HD Cabin View…'
              : cameraMode === 'top-cutaway'
              ? is3DActive
                ? 'Activating Cutaway View…'
                : 'Opening Exterior / Interior Split View…'
              : 'Returning to Exterior Showcase…'}
          </span>
        </div>
      )}

      {/* Active Hotspot Detail Card */}
      {activeHotspot && (
        <div className="hotspot-card">
          <div className="hotspot-card-head">
            <span className="hotspot-metric">{activeHotspot.metric}</span>
            <button
              type="button"
              className="hotspot-close"
              onClick={() => setActiveHotspot(null)}
              aria-label="Close hotspot details"
            >
              <X size={14} />
            </button>
          </div>
          <h4>{activeHotspot.title}</h4>
          <p>{activeHotspot.description}</p>
        </div>
      )}

      {/* Bottom Floating Camera & Showroom Control Dock */}
      <div className="bottom-dock">
        <div className="dock-group">
          <button
            type="button"
            className={`dock-btn ${cameraMode === 'exterior' ? 'is-active' : ''}`}
            onClick={() => handleModeChange('exterior')}
          >
            <Car size={15} />
            <span>Exterior</span>
          </button>

          <button
            type="button"
            className={`dock-btn hero-enter ${
              cameraMode === 'interior' ? 'is-active' : ''
            }`}
            onClick={() => handleModeChange('interior')}
          >
            <Armchair size={15} />
            <span>Enter Cabin</span>
          </button>

          <button
            type="button"
            className={`dock-btn ${cameraMode === 'top-cutaway' ? 'is-active' : ''}`}
            onClick={() => handleModeChange('top-cutaway')}
          >
            <Layers size={15} />
            <span>{is3DActive ? 'Cutaway' : 'Split View'}</span>
          </button>
        </div>

        {is3DActive && (
          <>
            <div className="dock-divider" />
            <div className="dock-group">
              {hasDoors && (
                <button
                  type="button"
                  className={`dock-btn ${doorsOpen ? 'is-active' : ''}`}
                  onClick={() => setDoorsOpen((v) => !v)}
                  title="Toggle 3D Hinged Doors"
                >
                  <DoorOpen size={15} />
                  <span>{doorsOpen ? 'Close Doors' : 'Open Doors'}</span>
                </button>
              )}

              <button
                type="button"
                className={`dock-btn ${
                  autoRotate && cameraMode !== 'interior' ? 'is-active' : ''
                }`}
                onClick={() => setAutoRotate((v) => !v)}
                disabled={cameraMode === 'interior'}
                title="Toggle Turntable Spin"
              >
                <RotateCw size={15} />
                <span>Spin</span>
              </button>
            </div>
          </>
        )}

        <div className="dock-divider" />

        <div className="dock-group" aria-label="Studio lighting presets">
          <button
            type="button"
            className={`dock-icon-btn ${lightingPreset === 'showroom' ? 'is-active' : ''}`}
            onClick={() => setLightingPreset('showroom')}
            title="Showroom Studio Lighting"
          >
            <Sun size={15} />
          </button>
          <button
            type="button"
            className={`dock-icon-btn ${lightingPreset === 'sunset' ? 'is-active' : ''}`}
            onClick={() => setLightingPreset('sunset')}
            title="Golden Sunset Lighting"
          >
            <Sunrise size={15} />
          </button>
          <button
            type="button"
            className={`dock-icon-btn ${lightingPreset === 'night' ? 'is-active' : ''}`}
            onClick={() => setLightingPreset('night')}
            title="Night Cabin Glow"
          >
            <Moon size={15} />
          </button>
        </div>
      </div>

      {/* Subtle Bottom Helper Hint */}
      <div className="viewport-hint">
        <Eye size={12} />
        <span>
          {is3DActive
            ? cameraMode === 'interior'
              ? 'Drag to look 360° inside 3D cabin • Click glowing pins for cockpit tech'
              : 'Drag to orbit 360° • Scroll to zoom • Click pins or Enter Cabin'
            : cameraMode === 'interior'
            ? 'Drag to pan HD cockpit • Click zoom or Enter Exterior'
            : cameraMode === 'top-cutaway'
            ? 'Drag the center slider to compare Exterior & Interior'
            : 'Move pointer for studio tilt • Click Enter Cabin for interior warp'}
        </span>
      </div>
    </div>
  );
}

export default App;
