import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
export interface SceneControl {
  pose(path: string, mode: number): void;
  look(x: number, y: number): void;
  dispose(): void;
}
import { stageProps } from './props';
import type { Reaction } from './activity';
import { screenShader } from './display';

export async function mountScene(canvas: HTMLCanvasElement, activity: { level: number; busy: boolean; speaking: boolean; thinking: boolean; searching:boolean }) {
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
    uCover: { value: 0 },
    uSpeech: { value: 0 },
    uThink: { value: 0 },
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
  const bloom = new T.Mesh(new T.RingGeometry(1.37,1.54,72),
    new T.MeshBasicMaterial({color:'#db9dff',transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false}));
  bloom.rotation.x = -Math.PI/2;
  bloom.position.y = .062;
  base.add(bloom);
  rig.add(base);

  const halo = new T.Group();
  rig.add(halo);
  for (let i=0; i<2; i++) {
    const ring = new T.Mesh(new T.TorusGeometry(1.55+i*.13,.012,5,64),
      new T.MeshBasicMaterial({color:i ? '#ba8cff' : '#89f6d1',transparent:true,opacity:.6}));
    ring.rotation.x = 1.1+i*.14;
    halo.add(ring);
  }
  const dots = new Float32Array(32*3);
  for (let i=0;i<32;i++) {
    const a = i*Math.PI/16, radius=1.72+.12*Math.cos(i*5);
    dots.set([Math.cos(a)*radius,Math.sin(a)*radius*.5,Math.sin(a)*.5],i*3);
  }
  const dust = new T.BufferGeometry();
  dust.setAttribute('position',new T.BufferAttribute(dots,3));
  const specks=new T.Points(dust,new T.PointsMaterial({color:'#e8c9ff',size:.028}));
  halo.add(specks);
  const props = stageProps(rig);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pose = { yaw: -0.3, tilt: 0.11, roll: 0, dock: 1, mix: 1 };
  const travel = { x:0, y:0, zoom:1, squash:1, turn:0, shake:0, nod:0 };
  const gaze = new T.Vector2(), target = new T.Vector2();
  function look(x:number,y:number) { target.set(T.MathUtils.clamp(x,-1,1),T.MathUtils.clamp(y,-1,1)); }
  function follow(e: PointerEvent | FocusEvent) {
    if (!(e.target instanceof Element)) return;
    const hit = e.target.closest('button:not(.head-hit),a,input,textarea,select,summary');
    const box = hit?.getBoundingClientRect();
    const x = box ? box.left+box.width/2 : 'clientX' in e ? e.clientX : innerWidth/2;
    const y = box ? box.top+box.height/2 : 'clientY' in e ? e.clientY : innerHeight/2;
    const center = frame.getBoundingClientRect();
    look((x-center.left-center.width/2)/(innerWidth*.48),(y-center.top-center.height/2)/(innerHeight*.48));
  }
  const relax = () => look(0,0);
  const reaction = (e:Event) => {
    if (motion.matches) return;
    if ((e as CustomEvent<Reaction>).detail === 'success') {
      gsap.fromTo(travel,{y:.14,nod:.16},{y:0,nod:0,duration:.58,ease:'bounce.out',overwrite:'auto'});
    } else {
      gsap.fromTo(travel,{shake:-.12},{keyframes:[{shake:.12},{shake:-.075},{shake:.04},{shake:0}],duration:.42,overwrite:'auto'});
    }
  };
  document.addEventListener('pointermove',follow,{passive:true});
  document.addEventListener('focusin',follow);
  document.addEventListener('pointerleave',relax);
  window.addEventListener('turant-reaction',reaction);
  let variant = 0,
    last = 0,
    samples = 0,
    slowTime = 0,
    visible = true,
    searching = false;
  let recordingResolution = activity.busy;
  function size() {
    const w = frame.clientWidth,
      h = frame.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, recordingResolution ? 1 : innerWidth < 761 ? 1.5 : 1.75, [0.85, 1.3, 1.75][tier]));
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
    if (recordingResolution !== activity.busy) {
      recordingResolution = activity.busy;
      size();
    }
    const time = motion.matches ? 0 : now / 1000;
    gaze.lerp(target,1-Math.exp(-Math.min(ms,100)*.009));
    const still=motion.matches, x=still ? 0 : gaze.x, y=still ? 0 : gaze.y;
    const covered=document.activeElement instanceof HTMLInputElement && document.activeElement.type==='password';
    uniforms.uCover.value=covered ? 1 : 0;
    uniforms.uThink.value=activity.thinking ? 1 : 0;
    uniforms.uSpeech.value=activity.speaking ? 1 : 0;
    pivot.rotation.set(pose.tilt+y*.28+travel.nod+(covered ? .18 : 0), pose.yaw+x*.52+travel.turn+Math.sin(time*.7)*(searching || activity.searching ? .48 : .065), pose.roll+travel.shake);
    pivot.scale.set(travel.zoom/travel.squash,travel.zoom*travel.squash,travel.zoom);
    rig.position.set(travel.x,travel.y+Math.sin(time)*.016,0);
    halo.visible=activity.busy;
    halo.scale.setScalar(still ? 1 : 1+activity.level*.18+Math.sin(time*3)*.03);
    halo.rotation.z=still ? 0 : Math.sin(time*.6)*.11;
    specks.rotation.z=time*.19;
    base.position.y = -1.18;
    base.rotation.x = 0.26;
    base.scale.setScalar(Math.max(0.001, pose.dock));
    uniforms.uTime.value = time;
    uniforms.uMix.value = pose.mix;
    const level = activity.speaking ? 0.35 : activity.level;
    uniforms.uGlow.value = motion.matches ? 1 : 1 + level * 0.6;
    if (lamp) lamp.emissive.set(['#efd6ff', '#75f2c9', '#bedaff', '#ff633e'][variant]);
    props.update(time, still);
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
  let resizeFrame=0;
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame); resizeFrame=requestAnimationFrame(size);
  });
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
    look,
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
      gsap.fromTo(travel,{x:motion.matches?0:.22,turn:motion.matches?0:-.45,squash:motion.matches?1:.90},
        {x:0,turn:0,squash:1,zoom:activity.busy?1.13:path==='/'?1:[.93,.98,.90,.97][next],duration:motion.matches?0:.64,ease:'back.out(1.35)',overwrite:'auto'});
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
      gsap.killTweensOf([pose,travel]);
      document.removeEventListener('pointermove',follow);
      document.removeEventListener('focusin',follow);
      document.removeEventListener('pointerleave',relax);
      window.removeEventListener('turant-reaction',reaction);
      props.dispose();
      dust.dispose(); specks.material.dispose();
      resize.disconnect(); cancelAnimationFrame(resizeFrame);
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
