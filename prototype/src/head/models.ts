import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ModelName } from './ModelIcon';

// Miniatures share the head's studio lights. Each has a legible front and a bevelled silhouette.
export function makeModel(name:ModelName) {
  const root=new T.Group();
  const shell=new T.MeshStandardMaterial({color:'#fff3df',roughness:.29,metalness:.12});
  const violet=new T.MeshStandardMaterial({color:'#b28ae4',roughness:.31,metalness:.28});
  const dark=new T.MeshStandardMaterial({color:'#302339',roughness:.28});
  const ember=new T.MeshStandardMaterial({color:'#ff8255',roughness:.35,metalness:.25});
  function part(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0) {
    const mesh=new T.Mesh(g,m); mesh.position.set(x,y,z); root.add(mesh); return mesh;
  }
  const box=(w:number,h:number,d:number,m:T.Material,x=0,y=0,z=0)=>
    part(new RoundedBoxGeometry(w,h,d,2,Math.min(.07,d/3)),m,x,y,z);
  const disc=(r:number,h:number,m:T.Material,x=0,y=0,z=0)=>part(new T.CylinderGeometry(r,r,h,32),m,x,y,z);
  function plate(points:number[][],m:T.Material,z:number,depth:number) {
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    return part(new T.ExtrudeGeometry(shape,{depth,bevelSize:.025,bevelThickness:.025,bevelSegments:2,steps:1}),m,0,0,z);
  }
  function label(text:string,w:number,h:number,y:number,z:number) {
    const c=document.createElement('canvas'); c.width=256;c.height=128;
    const ctx=c.getContext('2d')!;ctx.font='bold 94px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#f6dcff';ctx.fillText(text,128,68);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
    part(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),0,y,z);
  }
  switch(name) {
    case 'coin':
      for(let i=0;i<4;i++) disc(.57,.14,i%2?ember:shell,-.19,-.47+i*.16);
      disc(.53,.14,violet,.19,.15,.24).rotation.x=Math.PI/2;
      label('₹',1.03,.76,.17,.32);
      break;
    case 'bank':
      box(1.42,.16,.74,shell,0,-.57);box(1.25,.1,.65,violet,0,-.44);
      for(const x of [-.43,0,.43]) disc(.11,.75,shell,x,-.02,.13);
      plate([[-.74,.38],[0,.79],[.74,.38]],violet,-.28,.56);
      break;
    case 'clock': {
      disc(.68,.2,violet).rotation.x=Math.PI/2;
      disc(.57,.05,shell,0,0,.12).rotation.x=Math.PI/2;
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        box(.04,.085,.035,dark,Math.sin(angle)*.48,Math.cos(angle)*.48,.16).rotation.z=-angle;
      }
      box(.06,.34,.045,dark,0,.14,.19);
      box(.30,.06,.055,ember,.12,-.04,.21).rotation.z=-.32;
      break;
    }
    case 'phone':
      box(.84,1.47,.20,shell);box(.74,1.32,.08,dark,0,0,.11);
      box(.27,.045,.024,violet,0,.55,.16);label('1930',.72,.4,.03,.16);
      box(.24,.055,.03,ember,0,-.52,.16);
      break;
    case 'document':
      plate([[-.53,-.71],[.53,-.71],[.53,.35],[.18,.7],[-.53,.7]],shell,-.08,.13);
      plate([[.18,.7],[.18,.35],[.53,.35]],violet,.065,.025);
      for(let i=0;i<4;i++)box(i===3?.44:.73,.045,.035,i===0?ember:violet,i===3?-.14:0,.14-i*.16,.08);
      break;
    case 'shield':
      plate([[0,-.74],[-.45,-.39],[-.63,.08],[-.63,.52],[0,.75],[.63,.52],[.63,.08],[.45,-.39]],violet,-.1,.19);
      box(.18,.4,.12,shell,-.19,-.02,.15).rotation.z=.73;
      box(.18,.69,.12,shell,.095,.085,.15).rotation.z=-.72;
      break;
  }
  return root;
}
