export type BodyType =
  | 'Hatchback'
  | 'SUV'
  | 'Coupe SUV'
  | 'Sedan'
  | 'Coupe'
  | 'Off-Roader';
export type FuelType = 'EV' | 'Petrol' | 'Diesel' | 'Hybrid';
export type MediaMode = 'glb' | 'hd-photo';

export type CameraMode = 'exterior' | 'interior' | 'top-cutaway';
export type StudioLightingPreset = 'showroom' | 'sunset' | 'night';

export interface CarColorOption {
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export interface CarHotspot {
  id: string;
  title: string;
  metric: string;
  description: string;
  /** Used in 3D space for .glb models, or % [x, y] (0..100) for HD photo views */
  position: [number, number, number];
  photoPosition?: [number, number];
}

export interface CarGlbConfig {
  url: string;
  paintMaterialMatches: string[];
  wheelNodeMatches?: string[];
  doorNodeNames?: {
    left?: string;
    right?: string;
    axis?: 'x' | 'y' | 'z';
    leftAngle?: number;
    rightAngle?: number;
  };
  roofNodeMatches?: string[];
  steeringNodeMatches?: string[];
  fallbackInteriorEye: [number, number, number];
  fallbackInteriorLookAt: [number, number, number];
  exteriorCameraOffset?: [number, number, number];
}

export interface CarPhotoConfig {
  exteriorUrl: string;
  interiorUrl: string;
  interiorCaption?: string;
}

export interface CarInteriorConfig {
  themeName: string;
  ambientDefaultHex: string;
  infotainmentTitle: string;
  highlights: string[];
}

export interface CarModel {
  id: string;
  brand: string;
  model: string;
  variant: string;
  tagline: string;
  mediaMode: MediaMode;
  exShowroomLakhs: number;
  maxExShowroomLakhs: number;
  onRoadFactor: number;
  bodyType: BodyType;
  fuelType: FuelType;
  specs: {
    power: string;
    torque: string;
    zeroToHundred: string;
    rangeOrMileage: string;
    drivetrain: string;
    safety: string;
    groundClearanceMm: number;
    bootLitres: number;
  };
  glbConfig?: CarGlbConfig;
  photoConfig?: CarPhotoConfig;
  colors: CarColorOption[];
  interior: CarInteriorConfig;
  exteriorHotspots: CarHotspot[];
  interiorHotspots: CarHotspot[];
}
