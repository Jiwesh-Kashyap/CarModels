import * as THREE from 'three';

export function createTurntableTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, size, size);

  const radial = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.48);
  radial.addColorStop(0, 'rgba(38, 48, 66, 0.45)');
  radial.addColorStop(0.55, 'rgba(17, 22, 31, 0.25)');
  radial.addColorStop(1, 'rgba(7, 9, 13, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, size, size);

  const rings = [180, 290, 390, 445];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 2 ? 'rgba(212, 175, 110, 0.22)' : 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = idx === 2 ? 2 : 1;
    ctx.stroke();
  });

  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const inner = i % 6 === 0 ? 378 : 384;
    const outer = 390;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.strokeStyle =
      i % 6 === 0 ? 'rgba(212, 175, 110, 0.36)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = i % 6 === 0 ? 2 : 1;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
