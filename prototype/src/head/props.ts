import * as T from 'three';
import { gsap } from 'gsap';
import { makeModel } from './models';
import { visibleModels, type ModelName } from './ModelIcon';

// Bake each inline icon once, using the same renderer and lighting as its moving stage model.
export function stageProps(renderer:T.WebGLRenderer, studio:T.Scene, rig:T.Group) {
  const cache=new Map<ModelName,T.Group>();
  const dock=new T.Group(); rig.add(dock);
  let shown:ModelName | undefined;
  function get(name:ModelName) {
    let model=cache.get(name);
    if(model) return model;
    model=makeModel(name); cache.set(name,model);
    const preview=new T.Scene();
    preview.environment=studio.environment;
    for(const obj of studio.children) if(obj instanceof T.Light) preview.add(obj.clone());
    preview.add(model);
    const camera=new T.OrthographicCamera(-.99,.99,.99,-.99,.1,20);
    camera.position.set(1.45,1.25,4.5); camera.lookAt(0,0,0);
    const n=112, target=new T.WebGLRenderTarget(n,n);
    target.texture.colorSpace=T.SRGBColorSpace;
    renderer.setRenderTarget(target); renderer.render(preview,camera);
    const buffer=new Uint8Array(n*n*4);renderer.readRenderTargetPixels(target,0,0,n,n,buffer);
    renderer.setRenderTarget(null);target.dispose();preview.remove(model);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
    const ctx=canvas.getContext('2d')!, pixels=ctx.createImageData(n,n);
    for(let i=0;i<n;i++)pixels.data.set(buffer.subarray((n-1-i)*n*4,(n-i)*n*4),i*n*4);
    ctx.putImageData(pixels,0,0);
    document.documentElement.style.setProperty('--model-'+name,'url('+canvas.toDataURL()+')');
    document.documentElement.classList.add('model-'+name);
    return model;
  }
  return {
    update(time:number,still:boolean) {
      for(const name of visibleModels.values()) get(name);
      // Multiple rail items can enter in one observer batch. Use their reading order.
      let first:HTMLElement | undefined;
      for (const el of visibleModels.keys()) {
        if (!first || el.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) first=el;
      }
      const next=first && visibleModels.get(first);
      if(next!==shown) {
        dock.clear(); shown=next;
        if(next) {
          dock.add(get(next));gsap.fromTo(dock.rotation,{y:still?-.28:-1.35},{y:-.28,duration:still?0:.6,ease:'back.out(1.4)',overwrite:true});
        }
      }
      dock.position.set(1.42,-.78+Math.sin(time*1.25)*.04,.9);
      dock.rotation.x=.12;dock.rotation.z=-.08+Math.sin(time*.7)*.045;dock.scale.setScalar(.78);
    },
    dispose() {
      gsap.killTweensOf(dock.rotation);
      dock.clear(); rig.remove(dock);
      cache.forEach((model,name)=>{
        document.documentElement.style.removeProperty('--model-'+name);
        document.documentElement.classList.remove('model-'+name);
        model.traverse(o=>{if(o instanceof T.Mesh){
          o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
        }});
      });
    }
  };
}
