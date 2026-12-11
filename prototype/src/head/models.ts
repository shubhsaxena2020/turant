import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ModelName } from './ModelIcon';

// Miniatures share the head's studio lights. Each has a legible front and a bevelled silhouette.
export function makeModel(name: ModelName) {
  const root = new T.Group();
  const shell = new T.MeshStandardMaterial({ color: '#fff3df', roughness: 0.29, metalness: 0.12 });
  const violet = new T.MeshStandardMaterial({ color: '#b28ae4', roughness: 0.31, metalness: 0.28 });
  const dark = new T.MeshStandardMaterial({ color: '#302339', roughness: 0.28 });
  const ember = new T.MeshStandardMaterial({ color: '#ff8255', roughness: 0.35, metalness: 0.25 });
  function part(g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  const box = (w: number, h: number, d: number, m: T.Material, x = 0, y = 0, z = 0) =>
    part(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.07, d / 3)), m, x, y, z);
  const disc = (r: number, h: number, m: T.Material, x = 0, y = 0, z = 0) =>
    part(new T.CylinderGeometry(r, r, h, 32), m, x, y, z);
  function plate(points: number[][], m: T.Material, z: number, depth: number) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return part(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelSize: 0.025,
        bevelThickness: 0.025,
        bevelSegments: 2,
        steps: 1,
      }),
      m,
      0,
      0,
      z,
    );
  }
  function label(text: string, w: number, h: number, y: number, z: number) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.font = 'bold 94px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6dcff';
    ctx.fillText(text, 128, 68);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    part(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      0,
      y,
      z,
    );
  }
  switch (name) {
    case 'coin':
      for (let i = 0; i < 4; i++) disc(0.57, 0.14, i % 2 ? ember : shell, -0.19, -0.47 + i * 0.16);
      disc(0.53, 0.14, violet, 0.19, 0.15, 0.24).rotation.x = Math.PI / 2;
      label('₹', 1.03, 0.76, 0.17, 0.32);
      break;
    case 'bank':
      box(1.42, 0.16, 0.74, shell, 0, -0.57);
      box(1.25, 0.1, 0.65, violet, 0, -0.44);
      for (const x of [-0.43, 0, 0.43]) disc(0.11, 0.75, shell, x, -0.02, 0.13);
      plate(
        [
          [-0.74, 0.38],
          [0, 0.79],
          [0.74, 0.38],
        ],
        violet,
        -0.28,
        0.56,
      );
      break;
    case 'clock': {
      disc(0.68, 0.2, violet).rotation.x = Math.PI / 2;
      disc(0.57, 0.05, shell, 0, 0, 0.12).rotation.x = Math.PI / 2;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        box(0.04, 0.085, 0.035, dark, Math.sin(angle) * 0.48, Math.cos(angle) * 0.48, 0.16).rotation.z = -angle;
      }
      box(0.06, 0.34, 0.045, dark, 0, 0.14, 0.19);
      box(0.3, 0.06, 0.055, ember, 0.12, -0.04, 0.21).rotation.z = -0.32;
      break;
    }
    case 'phone':
      box(0.84, 1.47, 0.2, shell);
      box(0.74, 1.32, 0.08, dark, 0, 0, 0.11);
      box(0.27, 0.045, 0.024, violet, 0, 0.55, 0.16);
      label('1930', 0.72, 0.4, 0.03, 0.16);
      box(0.24, 0.055, 0.03, ember, 0, -0.52, 0.16);
      break;
    case 'document':
      plate(
        [
          [-0.53, -0.71],
          [0.53, -0.71],
          [0.53, 0.35],
          [0.18, 0.7],
          [-0.53, 0.7],
        ],
        shell,
        -0.08,
        0.13,
      );
      plate(
        [
          [0.18, 0.7],
          [0.18, 0.35],
          [0.53, 0.35],
        ],
        violet,
        0.065,
        0.025,
      );
      for (let i = 0; i < 4; i++)
        box(
          i === 3 ? 0.44 : 0.73,
          0.045,
          0.035,
          i === 0 ? ember : violet,
          i === 3 ? -0.14 : 0,
          0.14 - i * 0.16,
          0.08,
        );
      break;
    case 'shield':
      plate(
        [
          [0, -0.74],
          [-0.45, -0.39],
          [-0.63, 0.08],
          [-0.63, 0.52],
          [0, 0.75],
          [0.63, 0.52],
          [0.63, 0.08],
          [0.45, -0.39],
        ],
        violet,
        -0.1,
        0.19,
      );
      box(0.18, 0.4, 0.12, shell, -0.19, -0.02, 0.15).rotation.z = 0.73;
      box(0.18, 0.69, 0.12, shell, 0.095, 0.085, 0.15).rotation.z = -0.72;
      break;
  }
  return root;
}
