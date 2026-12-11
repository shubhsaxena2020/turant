import * as T from 'three';
import { gsap } from 'gsap';
import { makeModel } from './models';
import { visibleModels, type ModelName } from './ModelIcon';

// The inline WebP views were baked from these same models. They remain visible
// when the stage is scrolled offscreen or the browser falls back to the poster.
export function stageProps(rig: T.Group) {
  const cache = new Map<ModelName, T.Group>();
  const dock = new T.Group();
  rig.add(dock);
  let shown: ModelName | undefined;

  return {
    update(time: number, still: boolean) {
      // Several icons can enter in one observer batch. Follow their reading order.
      let first: HTMLElement | undefined;
      for (const el of visibleModels.keys()) {
        if (!first || (el.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)) first = el;
      }
      const next = first && visibleModels.get(first);
      if (next !== shown) {
        dock.clear();
        shown = next;
        if (next) {
          let model = cache.get(next);
          if (!model) {
            model = makeModel(next);
            cache.set(next, model);
          }
          dock.add(model);
          gsap.fromTo(dock.rotation, { y: still ? -0.28 : -1.35 }, {
            y: -0.28, duration: still ? 0 : 0.6, ease: 'back.out(1.4)', overwrite: true,
          });
        }
      }
      dock.position.set(1.42, -0.78 + Math.sin(time * 1.25) * 0.04, 0.9);
      dock.rotation.set(0.12, dock.rotation.y, -0.08 + Math.sin(time * 0.7) * 0.045);
      dock.scale.setScalar(0.78);
    },
    dispose() {
      gsap.killTweensOf(dock.rotation);
      dock.clear();
      rig.remove(dock);
      cache.forEach(model => model.traverse(object => {
        if (object instanceof T.Mesh) {
          object.geometry.dispose();
          object.material.map?.dispose();
          object.material.dispose();
        }
      }));
    },
  };
}
