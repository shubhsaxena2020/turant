import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
export interface SceneControl {
  pose(path: string, mode: number): void;
  dispose(): void;
}
import { screenShader } from './display';

export async function mountScene(canvas: HTMLCanvasElement, activity: { level: number; busy: boolean; speaking: boolean }) {
  const frame = canvas.parentElement!;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const constrained = navigator.hardwareConcurrency <= 4 || (memory !== undefined && memory <= 4);
  let tier = constrained ? 0 : innerWidth < 761 ? 1 : 2;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !constrained,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const studio = new T.Scene();
  studio.background = new T.Color('#25202d');
  const panels: [number[], number[], string, number][] = [
    [[-4, 5, 3], [5, 3], '#fff0dc', 3.4],
    [[5, 2, 2], [2, 6], '#ddd4ff', 2.2],
    [[0, 4, -4], [7, 3], '#ffffff', 3],
    [[-3, -2, -3], [3, 5], '#f39d80', 1.3],
    [[1, -4, 4], [5, 0.7], '#a495b4', 0.65],
  ];
  for (const [pos, size, color, energy] of panels) {
    const light = new T.Mesh(
      new T.PlaneGeometry(size[0], size[1]),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(energy), side: T.DoubleSide }),
    );
    light.position.fromArray(pos);
    light.lookAt(0, 0, 0);
    studio.add(light);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.025).texture;
  pmrem.dispose();
  studio.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  const key = new T.DirectionalLight('#fff1df', 2.25);
  key.position.set(-3, 5, 6);
  const rim = new T.DirectionalLight('#c4a6ff', 1.75);
  rim.position.set(4, 1, -3);
  scene.add(key, rim, new T.AmbientLight('#e1cfee', 0.42));
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  camera.position.z = 12;
  const rig = new T.Group(),
    pivot = new T.Group();
  rig.add(pivot);
  scene.add(rig);
  const model = await fetch('/head/listener.glb');
  if (!model.ok) {
    renderer.dispose();
    throw new Error('Head model unavailable');
  }
  const gltf = await new GLTFLoader().parseAsync(await model.arrayBuffer(), '/head/');
  pivot.add(gltf.scene);
  const uniforms = {
    uTime: { value: 0 },
    uOld: { value: 0 },
    uNew: { value: 0 },
    uMix: { value: 0 },
    uGlow: { value: 1 },
  };
  let lamp: T.MeshStandardMaterial | undefined;
  gltf.scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const material = obj.material as T.MeshStandardMaterial;
    if (material.name === 'Lamp') lamp = material;
    if (material.name === 'Screen') {
      material.envMapIntensity = 0.6;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader =
          'varying vec2 panelUv;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\npanelUv = vec2(uv.x, 1.0-uv.y);',
          );
        shader.fragmentShader =
          screenShader +
          '\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance += panelLight();',
          );
      };
    }
  });
  const base = new T.Group();
  const disc = new T.Mesh(
    new T.CylinderGeometry(1.45, 1.32, 0.13, 72),
    new T.MeshStandardMaterial({ color: '#4c414e', metalness: 0.76, roughness: 0.26 }),
  );
  base.add(disc);
  const band = new T.Mesh(new T.TorusGeometry(1.37, 0.023, 8, 96), new T.MeshBasicMaterial({ color: '#e2a7ff' }));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.074;
  base.add(band);
  rig.add(base);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pose = { yaw: -0.3, tilt: 0.11, roll: 0, dock: 1, mix: 1 };
  let variant = 0,
    last = 0,
    samples = 0,
    slowTime = 0,
    visible = true,
    searching = false;
  function size() {
    const w = frame.clientWidth,
      h = frame.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 761 ? 1.5 : 1.75, [0.85, 1.3, 1.75][tier]));
    renderer.setSize(w, h, false);
    camera.left = -w / h;
    camera.right = w / h;
    camera.updateProjectionMatrix();
    rig.scale.setScalar(0.51 * Math.min(1, w / h));
  }
  function render(now: number) {
    const ms = now - last;
    if (last && (activity.busy || tier === 0) && ms < 1000 / 30) return;
    last = now;
    const time = motion.matches ? 0 : now / 1000;
    pivot.rotation.set(pose.tilt, pose.yaw + Math.sin(time * 0.7) * (searching ? 0.33 : 0.035), pose.roll);
    rig.position.y = Math.sin(time) * 0.016;
    base.position.y = -1.18;
    base.rotation.x = 0.26;
    base.scale.setScalar(Math.max(0.001, pose.dock));
    uniforms.uTime.value = time;
    uniforms.uMix.value = pose.mix;
    const level = activity.speaking ? 0.35 : activity.level;
    uniforms.uGlow.value = motion.matches ? 1 : 1 + level * 0.6;
    if (lamp) lamp.emissive.set(['#efd6ff', '#75f2c9', '#bedaff', '#ff633e'][variant]);
    renderer.render(scene, camera);
    if (ms < 500 && ms > 0 && !activity.busy) {
      samples++;
      slowTime += ms;
      if (samples >= 90) {
        if (slowTime / samples > 28 && tier > 0) {
          tier--;
          size();
        }
        samples = 0;
        slowTime = 0;
      }
    }
  }
  function sync() {
    last = 0;
    renderer.setAnimationLoop(visible && !document.hidden ? render : null);
  }
  const resize = new ResizeObserver(size);
  resize.observe(frame);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(frame);
  document.addEventListener('visibilitychange', sync);
  size();
  renderer.compile(scene, camera);
  render(performance.now());
  sync();
  return {
    pose(path: string, next: number) {
      searching =
        !['/', '/report', '/signin', '/signup', '/profile', '/home', '/cases'].includes(path) &&
        !path.startsWith('/cases/');
      uniforms.uOld.value = variant;
      uniforms.uNew.value = next;
      variant = next;
      pose.mix = 0;
      const pageYaw: Record<string, number> = {'/': -0.3, '/signup': -.36, '/signin': .2, '/home': -.18, '/profile': .15, '/cases': -.24};
      const yaw = pageYaw[path] ?? [-0.46, 0.12, 0.34, -0.18][next];
      gsap.to(pose, {
        yaw,
        tilt: path === '/' ? 0.11 : 0.16,
        roll: next === 3 ? -0.09 : 0,
        dock: path === '/' ? 1 : 0,
        mix: 1,
        duration: motion.matches ? 0 : 0.7,
        overwrite: true,
        ease: next === 3 ? 'back.out(1.4)' : 'power2.out',
      });
    },
    dispose() {
      renderer.setAnimationLoop(null);
      gsap.killTweensOf(pose);
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          for (const m of ([] as T.Material[]).concat(o.material)) m.dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
