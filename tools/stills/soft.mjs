// tiny software renderer for the toy models: same camera, lights and colours as js/three/stage.js
import fs from 'fs';import zlib from 'zlib';
const hex=s=>{if(s[0]==='#'){let h=s.slice(1);if(h.length===3)h=[...h].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.substr(i,2),16)).concat(255)}const m=s.match(/[\d.]+/g).map(Number);return [m[0],m[1],m[2],Math.round((m[3]??1)*255)]};
function ctx(c){const g={fillStyle:'#000',
 buf(){if(!c.b||c.b.w!==c.width||c.b.h!==c.height)c.b={w:c.width,h:c.height,d:new Float32Array(c.width*c.height*4)};return c.b},
 px(x,y,w,h,f){const b=g.buf();for(let j=Math.max(0,Math.round(y));j<Math.min(b.h,Math.round(y+h));j++)for(let i=Math.max(0,Math.round(x));i<Math.min(b.w,Math.round(x+w));i++)f(b.d,(j*b.w+i)*4)},
 fillRect(x,y,w,h){const k=hex(g.fillStyle),a=k[3]/255;g.px(x,y,w,h,(d,o)=>{for(let i=0;i<3;i++)d[o+i]=d[o+i]*(1-a)+k[i]*a;d[o+3]=Math.max(d[o+3],255*a)})},
 clearRect(x,y,w,h){g.px(x,y,w,h,(d,o)=>d.fill(0,o,o+4))}};
 return new Proxy(g,{get:(t,k)=>k in t?t[k]:()=>({data:[]}),set:(t,k,v)=>(t[k]=v,true)})}
globalThis.document={createElement:()=>{const c={style:{},width:300,height:150,append(){}};let x;c.getContext=()=>x||(x=ctx(c));return c},documentElement:{dataset:{}},hidden:false,addEventListener(){}};
globalThis.matchMedia=()=>({matches:false});globalThis.window=globalThis;globalThis.addEventListener=()=>{};globalThis.innerWidth=1400;globalThis.innerHeight=900;
globalThis.Motion={reduced:false};
const T=await import('./vendor/three.custom.js'),M=await import('./js/three/models.js'),P=await import('./js/three/props.js');
const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4},srgb=c=>{c=Math.min(1,Math.max(0,c));return 255*(c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055)};
export function render(scene,camera,W,H,L,SS=3){ // L:{sky,ground,hemi,sun,sunI,dir,shR:[l,r,t,b],shPos,pts}
 const w=W*SS,h=H*SS,z=new Float32Array(w*h).fill(1e9),col=new Float32Array(w*h*4);
 scene.updateMatrixWorld(true);camera.aspect=W/H;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const vp=camera.projectionMatrix.clone().multiply(camera.matrixWorld.clone().invert());
 const tris=[];const v=new T.Vector3();
 scene.traverse(o=>{if(!o.isMesh)return;for(let q=o;q;q=q.parent)if(!q.visible)return;
  const g=o.geometry,pos=g.getAttribute('position'),uv=g.getAttribute('uv'),ix=g.index,n=ix?ix.count:pos.count,mats=o.material;
  for(let t=0;t<n;t+=3){const id=[0,1,2].map(k=>ix?ix.getX(t+k):t+k);
   let mt=mats;if(Array.isArray(mats)){const gr=g.groups.find(r=>t>=r.start&&t<r.start+r.count);mt=mats[gr?gr.materialIndex:0]}
   if(!mt.visible)continue;
   const p=id.map(i=>{v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);return [v.x,v.y,v.z]});
   const flip=o.matrixWorld.determinant()<0;
   tris.push({p:flip?[p[0],p[2],p[1]]:p,uv:uv?(flip?[id[0],id[2],id[1]]:id).map(i=>[uv.getX(i),uv.getY(i)]):null,mt,cast:o.castShadow})}});
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 // shadow map
 const D=nm(L.dir),X=nm(cr([0,1,0],D)),Y=cr(D,X),SN=1024,sm=new Float32Array(SN*SN).fill(-1e9),R=L.shR;
 const sp=p=>[(dt(p,X)-R[0])/(R[1]-R[0])*SN,(dt(p,Y)-R[3])/(R[2]-R[3])*SN,dt(p,D)];
 const ras=(a,b,c,W2,H2,f)=>{const ar=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(ar)<1e-9)return;
  const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W2-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H2-1,Math.ceil(Math.max(a[1],b[1],c[1])));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,u=((b[0]-px)*(c[1]-py)-(c[0]-px)*(b[1]-py))/ar,s=((c[0]-px)*(a[1]-py)-(a[0]-px)*(c[1]-py))/ar,q=1-u-s;if(u<0||s<0||q<0)continue;f(x,y,u,s,q)}};
 for(const t of tris)if(t.cast&&!t.mt.transparent){const s=t.p.map(sp);ras(s[0],s[1],s[2],SN,SN,(x,y,a,b,c)=>{const d=a*s[0][2]+b*s[1][2]+c*s[2][2],i=y*SN+x;if(d>sm[i])sm[i]=d})}
 const lit=p=>{const s=sp(p);let k=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const x=Math.floor(s[0]+i*1.6),y=Math.floor(s[1]+j*1.6);if(x<0||y<0||x>=SN||y>=SN||sm[y*SN+x]<=s[2]+.02)k++}return k/25};
 const C=c=>[c.r,c.g,c.b];const sky=C(new T.Color(L.sky)),gnd=C(new T.Color(L.ground)),sun=C(new T.Color(L.sun));
 const order=[...tris.filter(t=>!t.mt.transparent||t.mt.alphaTest>0),...tris.filter(t=>t.mt.transparent&&!(t.mt.alphaTest>0))];
 for(const t of order){const c=t.p.map(p=>{const q=[0,0,0,0],e=vp.elements;for(let i=0;i<4;i++)q[i]=e[i]*p[0]+e[4+i]*p[1]+e[8+i]*p[2]+e[12+i];return q});if(c.some(q=>q[3]<.05))continue;
  const s=c.map(q=>[(q[0]/q[3]+1)/2*w,(1-q[1]/q[3])/2*h,q[2]/q[3],1/q[3]]);
  const ar=(s[1][0]-s[0][0])*(s[2][1]-s[0][1])-(s[2][0]-s[0][0])*(s[1][1]-s[0][1]),front=ar<0,side=t.mt.side;
  if(side===0&&!front||side===1&&front)continue;
  let N=nm(cr(sub(t.p[1],t.p[0]),sub(t.p[2],t.p[0])));if(!front)N=N.map(x=>-x);
  const mt=t.mt,mc=mt.color?C(mt.color):[1,1,1],basic=mt.isMeshBasicMaterial||mt.type==='MeshBasicMaterial',shM=mt.type==='ShadowMaterial'||mt.isShadowMaterial,tx=mt.map&&mt.map.image&&(mt.map.image.b);
  if(mt.opacity===0)continue;
  const nl=Math.max(0,dt(N,D)),hk=N[1]*.5+.5;
  ras(s[0],s[1],s[2],w,h,(x,y,a,b,q)=>{const d=a*s[0][2]+b*s[1][2]+q*s[2][2],i=y*w+x;if(d>z[i]-(1e-7))return;
   const iw=a*s[0][3]+b*s[1][3]+q*s[2][3],k=[a*s[0][3]/iw,b*s[1][3]/iw,q*s[2][3]/iw];
   let base=mc,al=mt.opacity??1;
   if(tx&&t.uv){const U=(k[0]*t.uv[0][0]+k[1]*t.uv[1][0]+k[2]*t.uv[2][0])*(mt.map.repeat?.x||1),V=(k[0]*t.uv[0][1]+k[1]*t.uv[1][1]+k[2]*t.uv[2][1])*(mt.map.repeat?.y||1),rp=mt.map.wrapS===1000,f=q=>rp?q-Math.floor(q):Math.min(.99999,Math.max(0,q));
    const o=(Math.floor((1-f(V)-1e-9)*tx.h)*tx.w+Math.floor(f(U)*tx.w))*4;if(mt.alphaTest>0&&tx.d[o+3]/255<mt.alphaTest)return;base=[lin(tx.d[o])*mc[0],lin(tx.d[o+1])*mc[1],lin(tx.d[o+2])*mc[2]]}
   const P3=[0,1,2].map(j=>k[0]*t.p[0][j]+k[1]*t.p[1][j]+k[2]*t.p[2][j]);let out;
   if(shM){al=(mt.opacity)*(1-lit(P3));if(al<=0.001)return;out=mc}
   else if(basic)out=base;else{const sh=nl>0?lit(P3):0;out=[0,1,2].map(j=>{let I=(gnd[j]+(sky[j]-gnd[j])*hk)*L.hemi+sun[j]*L.sunI*nl*sh;return base[j]*I/Math.PI});
    for(const pl of L.pts||[]){const e=sub(pl.p,P3),dl=Math.hypot(...e),nd=Math.max(0,dt(N,e.map(x=>x/dl)));const f=pl.i*Math.pow(dl,-pl.decay)*Math.pow(Math.max(0,1-(dl/pl.dist)**4),2)*nd/Math.PI;for(let j=0;j<3;j++)out[j]+=base[j]*pl.c[j]*f}}
   const o=i*4,ba=col[o+3];for(let j=0;j<3;j++)col[o+j]=(out[j]*al+col[o+j]*ba*(1-al))/(al+ba*(1-al)||1);col[o+3]=al+ba*(1-al);if(al>.99||mt.alphaTest>0)z[i]=d});
 }
 const img=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let r=[0,0,0],A=0;for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const o=((y*SS+j)*w+x*SS+i)*4,a=col[o+3];A+=a;for(let c=0;c<3;c++)r[c]+=srgb(col[o+c])*a}
  const o=y*(W*4+1)+1+x*4;for(let c=0;c<3;c++)img[o+c]=A?Math.round(r[c]/A):0;img[o+3]=Math.round(A/SS/SS*255)}
 return {W,H,img}}
export function png({W,H,img},f){const crcT=[...Array(256)].map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});const crc=b=>{let c=~0;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return ~c>>>0};
 const ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),l=Buffer.alloc(4),e=Buffer.alloc(4);l.writeUInt32BE(d.length);e.writeUInt32BE(crc(b));return Buffer.concat([l,b,e])};const hd=Buffer.alloc(13);hd.writeUInt32BE(W);hd.writeUInt32BE(H,4);hd[8]=8;hd[9]=6;
 fs.writeFileSync(f,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',hd),ch('IDAT',zlib.deflateSync(img)),ch('IEND',Buffer.alloc(0))]))}
export const LIGHT={sky:0xfff6e6,ground:0x5b4a9e,hemi:2.2,sun:0xffffff,sunI:2.0,dir:[2.5,4,3]};
export function model(id,W,H,o={}){const B={...M.BUILDERS,...P.PROPS},size=o.size||2,s=new T.Scene(),md=M.normalize(B[id](),size);md.userData.tick&&md.userData.tick(o.t??.4);
 const gr=new T.Mesh(new T.PlaneGeometry(12,8),new T.ShadowMaterial({color:0x1b1633,opacity:.16}));gr.rotation.x=-Math.PI/2;s.add(gr);s.add(md);md.rotation.y=o.front?0:id in P.PROPS?.1:-.5;
 const hg=md.userData.height,d=o.dist||5.1,cam=new T.PerspectiveCamera(30,W/H,.1,50);cam.position.set(d*(o.front?0:.42),hg/2+d*.28,d*(o.front?.96:.86));cam.lookAt(0,hg/2,0);
 return render(s,cam,W,H,{...LIGHT,shR:[-size,size,2,-2]},o.ss||3)}
export {T,M,P};
