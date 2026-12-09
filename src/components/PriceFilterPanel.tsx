import React, { useRef } from 'react';
import {
  Box,
  Camera,
  Fuel,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { BodyType, CarModel, FuelType, MediaMode } from '../types/car';
import { formatIndianPrice } from '../data/cars';

export type SortOrder = 'price-asc' | 'price-desc' | 'power-desc';

interface PriceFilterPanelProps {
  isOpen: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  minPriceLakhs: number;
  maxPriceLakhs: number;
  onMinPriceChange: (val: number) => void;
  onMaxPriceChange: (val: number) => void;
  selectedBody: BodyType | 'All';
  onBodyChange: (val: BodyType | 'All') => void;
  selectedFuel: FuelType | 'All';
  onFuelChange: (val: FuelType | 'All') => void;
  selectedMedia: MediaMode | 'All';
  onMediaChange: (val: MediaMode | 'All') => void;
  sortOrder: SortOrder;
  onSortChange: (val: SortOrder) => void;
  showOnRoad: boolean;
  onToggleOnRoad: () => void;
  filteredCars: CarModel[];
  selectedCarId: string;
  onSelectCar: (car: CarModel) => void;
  onResetFilters: () => void;
}

const BODY_TYPES: Array<BodyType | 'All'> = [
  'All',
  'Hatchback',
  'SUV',
  'Coupe SUV',
  'Sedan',
  'Coupe',
  'Off-Roader',
];

const FUEL_TYPES: Array<FuelType | 'All'> = ['All', 'EV', 'Petrol', 'Diesel'];

// Piecewise mapping: 0..55 covers 5L..45L (fine Indian mass-market increments),
// 55..100 covers 45L..420L (luxury & supercars up to ₹4.20 Cr).
function sliderToLakhs(sliderVal: number): number {
  const s = Math.max(0, Math.min(100, sliderVal));
  if (s <= 55) {
    return Math.round((5 + (s / 55) * 40) * 2) / 2;
  }
  return Math.round(45 + ((s - 55) / 45) * 375);
}

function lakhsToSlider(lakhs: number): number {
  if (lakhs <= 45) {
    return ((lakhs - 5) / 40) * 55;
  }
  return 55 + ((lakhs - 45) / 375) * 45;
}

export const PriceFilterPanel: React.FC<PriceFilterPanelProps> = ({
  isOpen,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  minPriceLakhs,
  maxPriceLakhs,
  onMinPriceChange,
  onMaxPriceChange,
  selectedBody,
  onBodyChange,
  selectedFuel,
  onFuelChange,
  selectedMedia,
  onMediaChange,
  sortOrder,
  onSortChange,
  showOnRoad,
  onToggleOnRoad,
  filteredCars,
  selectedCarId,
  onSelectCar,
  onResetFilters,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const minSlider = lakhsToSlider(minPriceLakhs);
  const maxSlider = lakhsToSlider(maxPriceLakhs);

  const presets = [
    { label: 'All', min: 5, max: 420 },
    { label: 'Under ₹15L', min: 5, max: 15 },
    { label: '₹10L – ₹30L', min: 10, max: 30 },
    { label: '₹30L – ₹95L', min: 30, max: 95 },
    { label: '₹1 Cr+', min: 100, max: 420 },
  ];

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      inputRef.current?.focus();
      return;
    }
    onSearchSubmit();
  };

  return (
    <aside className={`glass-panel left-panel ${isOpen ? 'is-open' : 'is-collapsed'}`}>
      <div className="panel-section">
        <div className="panel-title-row">
          <div className="panel-title">
            <SlidersHorizontal size={15} />
            <span>India Price &amp; Spec Filter</span>
          </div>
          <button
            type="button"
            className="icon-text-btn"
            onClick={onResetFilters}
            title="Reset all filters"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>

        {/* Working Search Form with Clickable Search & Clear Buttons */}
        <form className="search-box" onSubmit={handleFormSubmit}>
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search SL 63, Ferrari, Creta, BE 6..."
            aria-label="Search car models"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => {
                onSearchChange('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              title="Clear search"
            >
              <X size={13} />
            </button>
          )}
          <button
            type="submit"
            className="search-submit-btn"
            aria-label="Search cars"
            title="Search cars"
          >
            <Search size={14} />
          </button>
        </form>

        {/* Showcase Format Toggle (All / Real 3D .GLB / HD Photo) */}
        <div className="pricing-mode-row">
          <span className="muted-label">Experience</span>
          <div className="segmented-mini">
            <button
              type="button"
              className={selectedMedia === 'All' ? 'active' : ''}
              onClick={() => onMediaChange('All')}
            >
              All
            </button>
            <button
              type="button"
              className={selectedMedia === 'glb' ? 'active' : ''}
              onClick={() => onMediaChange('glb')}
            >
              3D .GLB
            </button>
            <button
              type="button"
              className={selectedMedia === 'hd-photo' ? 'active' : ''}
              onClick={() => onMediaChange('hd-photo')}
            >
              HD Photos
            </button>
          </div>
        </div>

        {/* Ex-Showroom vs On-Road Toggle */}
        <div className="pricing-mode-row">
          <span className="muted-label">Price Basis</span>
          <div className="segmented-mini">
            <button
              type="button"
              className={!showOnRoad ? 'active' : ''}
              onClick={() => showOnRoad && onToggleOnRoad()}
            >
              Ex-Showroom
            </button>
            <button
              type="button"
              className={showOnRoad ? 'active' : ''}
              onClick={() => !showOnRoad && onToggleOnRoad()}
            >
              Est. On-Road
            </button>
          </div>
        </div>

        {/* Dual Range Price Slider */}
        <div className="price-range-block">
          <div className="price-readout">
            <span>Budget Range</span>
            <strong>
              {formatIndianPrice(minPriceLakhs)} – {formatIndianPrice(maxPriceLakhs)}
            </strong>
          </div>

          <div className="dual-slider-wrap">
            <div className="dual-slider-track" />
            <div
              className="dual-slider-fill"
              style={{
                left: `${minSlider}%`,
                width: `${Math.max(0, maxSlider - minSlider)}%`,
              }}
            />
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={minSlider}
              aria-label="Minimum price"
              onChange={(e) => {
                const next = sliderToLakhs(Number(e.target.value));
                onMinPriceChange(Math.min(next, maxPriceLakhs - 1));
              }}
              className="dual-range-input"
            />
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={maxSlider}
              aria-label="Maximum price"
              onChange={(e) => {
                const next = sliderToLakhs(Number(e.target.value));
                onMaxPriceChange(Math.max(next, minPriceLakhs + 1));
              }}
              className="dual-range-input"
            />
          </div>

          <div className="slider-ticks">
            <span>₹5L</span>
            <span>₹25L</span>
            <span>₹45L</span>
            <span>₹2.2Cr</span>
            <span>₹4.2Cr</span>
          </div>

          <div className="chip-row">
            {presets.map((p) => {
              const active =
                Math.abs(minPriceLakhs - p.min) < 0.6 &&
                Math.abs(maxPriceLakhs - p.max) < 1.5;
              return (
                <button
                  key={p.label}
                  type="button"
                  className={`filter-chip ${active ? 'active' : ''}`}
                  onClick={() => {
                    onMinPriceChange(p.min);
                    onMaxPriceChange(p.max);
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Type Filter */}
        <div className="filter-group">
          <span className="muted-label">Body Style</span>
          <div className="chip-row">
            {BODY_TYPES.map((bt) => (
              <button
                key={bt}
                type="button"
                className={`filter-chip ${selectedBody === bt ? 'active' : ''}`}
                onClick={() => onBodyChange(bt)}
              >
                {bt}
              </button>
            ))}
          </div>
        </div>

        {/* Powertrain */}
        <div className="filter-group">
          <span className="muted-label">
            <Fuel size={11} style={{ display: 'inline', marginRight: 4 }} />
            Powertrain
          </span>
          <div className="chip-row">
            {FUEL_TYPES.map((ft) => (
              <button
                key={ft}
                type="button"
                className={`filter-chip ${selectedFuel === ft ? 'active' : ''}`}
                onClick={() => onFuelChange(ft)}
              >
                {ft}
              </button>
            ))}
          </div>
        </div>

        <div className="sort-row">
          <span className="muted-label">
            Showing <strong>{filteredCars.length}</strong>{' '}
            {filteredCars.length === 1 ? 'model' : 'models'}
          </span>
          <select
            value={sortOrder}
            onChange={(e) => onSortChange(e.target.value as SortOrder)}
            className="sort-select"
            aria-label="Sort cars"
          >
            <option value="price-asc">Price: Low → High</option>
            <option value="price-desc">Price: High → Low</option>
            <option value="power-desc">Power: Highest</option>
          </select>
        </div>
      </div>

      {/* Filtered Vehicle List */}
      <div className="car-list-scroll">
        {filteredCars.length === 0 ? (
          <div className="empty-state">
            <Sparkles size={20} />
            <p>No models match this exact filter combination.</p>
            <button type="button" className="primary-pill-btn" onClick={onResetFilters}>
              Show All Models
            </button>
          </div>
        ) : (
          filteredCars.map((c) => {
            const isSelected = c.id === selectedCarId;
            const displayPrice = showOnRoad
              ? c.exShowroomLakhs * c.onRoadFactor
              : c.exShowroomLakhs;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCar(c)}
                className={`car-list-card ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="car-card-top">
                  <div>
                    <span className="car-brand">{c.brand}</span>
                    <h4 className="car-name">{c.model}</h4>
                  </div>
                  <div className="car-card-badges">
                    <span
                      className={`media-badge ${
                        c.mediaMode === 'glb' ? 'is-glb' : 'is-hd'
                      }`}
                    >
                      {c.mediaMode === 'glb' ? (
                        <>
                          <Box size={10} /> 3D
                        </>
                      ) : (
                        <>
                          <Camera size={10} /> HD
                        </>
                      )}
                    </span>
                    <span className={`fuel-badge fuel-${c.fuelType.toLowerCase()}`}>
                      {c.fuelType}
                    </span>
                  </div>
                </div>
                <div className="car-card-meta">
                  <span>{c.bodyType}</span>
                  <span>•</span>
                  <span>{c.specs.power}</span>
                  <span>•</span>
                  <span>{c.specs.rangeOrMileage}</span>
                </div>
                <div className="car-card-price-row">
                  <span className="car-price">{formatIndianPrice(displayPrice)}</span>
                  <span className="car-price-sub">
                    {showOnRoad ? 'Est. On-Road' : 'Ex-Showroom'}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
