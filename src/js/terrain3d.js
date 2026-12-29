/* Altitude • one track, in metres. The distant field comes from the existing
   Mapzen Terrarium tiles (CC BY), surface scans from ambientCG (CC0).
   Shader colours below are display RGB, including the Kelvin approximation. */
import { garden } from './garden.js';

const root = document.documentElement;
const stage = document.querySelector('#stage');
const query = new URLSearchParams(location.search);
const still = query.has('still');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse), (hover: none)');
const section = [...document.querySelectorAll('[data-alt]')].filter(s => s.id !== 'arcade');
/* The climb is read in real metres now: Nanda Devi's valley floor at 2,066 m
   up to the 7,790 m summit. Every threshold below is one of these heights. */
const DEM_FLOOR=2066, DEM_TOP=7790, DEM_SPAN=DEM_TOP-DEM_FLOOR, DEM_SCENE=2400;
const DEM_EXAG=DEM_SCENE/DEM_SPAN, TOP=DEM_TOP;
const BANDS_3D = [
  {key:'base', start:2066, eye:2.2, pitch:8, fov:52, az:96, el:14, kelvin:4300, power:1, fog:.00018, day:0xdfe6ec, sky:0x639cc1, bounce:.32, wind:.4, ev:0},
  {key:'forest', start:2900, eye:1.8, pitch:4, fov:58, az:118, el:26, kelvin:5600, power:.22, fog:.00055, day:0xb9c3b4, sky:0x89a599, bounce:.35, wind:.3, ev:0},
  {key:'meadow', start:3700, eye:2, pitch:10, fov:62, az:140, el:44, kelvin:5400, power:1, fog:.00022, day:0xe8eef2, sky:0x428dc5, bounce:.4, wind:.9, ev:.3},
  {key:'rock', start:4700, eye:1.6, pitch:6, fov:50, az:250, el:22, kelvin:2900, power:1, fog:.00015, day:0x3a2a22, sky:0x656584, bounce:.27, wind:4, ev:0.25,
   dusk:{el:2,kelvin:2200,power:.35,fog:.00060}},
  {key:'glacier', start:5900, eye:1.9, pitch:2, fov:56, az:200, el:12, kelvin:7500, power:1, fog:.00012, day:0xd8e8f4, sky:0x4580a8, bounce:.45, wind:6, ev:0},
  {key:'summit', start:7000, eye:1.7, pitch:-4, fov:68, az:210, el:6, kelvin:4800, power:1, fog:.00008, day:0xeaf2f8, sky:0x669ecc, bounce:.3, wind:9, ev:0,
   bloom:{el:14,kelvin:3600,fog:.00004,ev:.4}}
];
const clamp = x => Math.max(0, Math.min(x,1));
const mix = (x,y,t) => x+(y-x)*t;
function ease(a,b,x) {
  const t = clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
const rad = Math.PI/180;
const rgb = hex => [hex>>16,(hex>>8)&255,hex&255].map(v=>v/255);
function sunlight(k) {
  const t=k/100;
  return [t<66?1:1.29294*(t-60)**-.1332,
    t<66?.39008*Math.log(t)-.63184:1.12989*(t-60)**-.07551,
    t>=66?1:t<19?0:.5432*Math.log(t-10)-1.19625].map(clamp);
}
function randomStream(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296);
}

/* ── the real sun over Nanda Devi ────────────────────────────────────────
   The light is no longer a curve fitted to a scroll value: the elevation and
   azimuth come from the clock, for this massif's own coordinates, so 6 am,
   noon, 6 pm and midnight are four different skies. NOAA's low-cost solar
   position: a fraction of a degree, which is all a key light needs. */
const SITE={lat:30.3436,lon:79.9708};
function solar(date){
  const start=Date.UTC(date.getUTCFullYear(),0,1);
  const doy=(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-start)/864e5+1;
  const utc=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
  const g=2*Math.PI/365*(doy-1+(utc-12)/24);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const tst=utc*60+eq+SITE.lon*4;
  const ha=(tst/4-180)*rad, lat=SITE.lat*rad;
  const cosZ=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(ha);
  const elev=90-Math.acos(Math.max(-1,Math.min(1,cosZ)))/rad;
  const az=(Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))/rad+180+360)%360;
  return {elev,az};
}
/* ?clock=6.5 pins the IST hour so the four ends of the day can be looked at. */
const hourParam=query.get('clock');
function solarNow(){
  const now=new Date();
  if(hourParam==null) return solar(now);
  const ist=new Date(now.getTime()+330*60000);
  const h=parseFloat(hourParam)||0;
  const at=new Date(Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate(),
    Math.floor(h),Math.round((h%1)*60))-330*60000);
  return solar(at);
}
/* Amber on the horizon, neutral high up, moonlight after dark. */
function sunTint(e){
  if(e<=-6) return 11000;
  return mix(1900,5600,clamp((e+2)/32))+(e>34?(e-34)*26:0);
}
function sunStrength(e){
  if(e<=-6) return .05;
  if(e<0) return .05+.12*clamp((e+6)/6);
  return .17+.83*Math.sin(Math.min(Math.PI/2,e*rad*1.35));
}

// Keep app.js in charge of scroll and its .14 damping. Its review transform
// uses a percentage of total height, which includes the long cinema and arcade.
function locate() {
  if (!still || !query.has('at')) return;
  const alt = Number(query.get('at'));
  const target = section.reduce((a,b)=>Math.abs(b.dataset.alt-alt)<Math.abs(a.dataset.alt-alt)?b:a);
  const top = alt>7000 && alt<7700 ? section.at(-1).offsetTop-innerHeight*1.15 : target.offsetTop;
  root.style.setProperty('--still-position','translate3d(0,'+(-top-(+query.get('off')||0))+'px,0)');
}
function keyboard(e) {
  if (still || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey ||
      !['PageUp','PageDown'].includes(e.key) || e.target.closest('input,textarea,select,[contenteditable],dialog') ||
      document.querySelector('dialog[open],body.is-cv')) return;
  e.preventDefault();
  document.querySelector('#entry-go')?.click();
  const down=e.key==='PageDown';
  const next=down?section.find(s=>s.offsetTop>scrollY+8):section.findLast(s=>s.offsetTop<scrollY-8);
  scrollTo({top:next?.offsetTop??(down?section.at(-1).offsetTop:0),behavior:reduced.matches?'instant':'smooth'});
}
addEventListener('keydown',keyboard);

// Two short environmental sounds. Only a user's Sound press can arm them.
function acoustics() {
  const button=document.querySelector('[data-s=sound]');
  let ctx,active;
  button?.addEventListener('click',()=>{
    if(!window.Senses?.isOn('sound')) { active?.stop(); return; }
    if(window.AudioContext) { ctx??=new AudioContext(); ctx.resume(); }
  });
  document.addEventListener('altitude:band',({detail:{key}})=>{
    if(!ctx || !window.Senses?.isOn('sound') || document.hidden || reduced.matches) return;
    if(key!=='forest'&&key!=='glacier')return;
    const bird=key==='forest',duration=bird?.41:3.8;
    const wave=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
    wave.type=bird?'sine':'triangle';
    wave.frequency.setValueCurveAtTime(bird?[2110,2520,3450,2770,2210]:[94,83,113,75,88,62,48],now,duration);
    gain.gain.setValueCurveAtTime([0,.013,.022,.009,.004,0],now,duration);
    wave.connect(gain).connect(ctx.destination);
    wave.start();wave.stop(now+duration);active=wave;
  });
}
function fallback() {
  root.classList.remove('world');
  stage.removeAttribute('data-terrain3d-on');
  stage.setAttribute('data-terrain3d-off','');
  document.dispatchEvent(new Event('terrain3d:off'));
}
async function boot() {
  const connection = navigator.connection || {};
  if (connection.saveData || /^(slow-)?[23]g$/.test(connection.effectiveType) || !window.WebGL2RenderingContext) return fallback();
  const canvas=document.createElement('canvas');
  canvas.className='vband__3d';
  canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl) return fallback();
  root.classList.toggle('world-section',still && !query.has('at'));
  root.classList.add('world');
  root.style.setProperty('--world-nav',(document.querySelector('.floatnav')?.offsetHeight||0)+'px');
  locate();
  acoustics();
  const anchor=document.getElementById(location.hash.slice(1))?.closest('[data-alt]');
  let linked=!still && !!anchor;
  if(linked) {
    document.getElementById('entry-go')?.click();
    // app.js retries a heading jump on load. Keep the landscape with its
    // heading until the first deliberate movement away from this camp.
    const align=()=>{if(linked)scrollTo({top:anchor.offsetTop,behavior:'instant'})};
    align();
    addEventListener('load',align,{once:true});
    for(const delay of [390,1250])setTimeout(align,delay);
    for(const ev of ['wheel','touchstart','keydown','hashchange']) addEventListener(ev,()=>{linked=false},{once:true,passive:true});
    addEventListener('pointerdown',e=>{if(!e.target.closest('[data-theme-toggle]'))linked=false},{passive:true});
  }
  window.dispatchEvent(new Event('resize'));
  const [T,dem,rock,normal,snow,ice,ao,rough,panorama] = await Promise.all([
    import('./vendor/three.module.min.js'),
    ...['height-dem.png','rock-color.webp','rock-normal.webp','snow-color.webp','snow-normal.webp','snow-ao.webp','snow-rough.webp'].map(async file=>{
      const image = new Image();
      image.src='/assets/terrain/'+file;
      await image.decode();
      return image;
    }),
    (async()=>{const img=document.querySelector('[data-band="base"] img');await img.decode();return img})()
  ]);
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false});
  renderer.debug.onShaderError=(ctx,program,vert,frag)=>{
    throw Error(ctx.getShaderInfoLog(vert)+' '+ctx.getShaderInfoLog(frag));
  };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(52,1,.16,80000);
  const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight();
  scene.add(sun,hemi);
  scene.fog=new T.FogExp2(0x0b1220,.00018);
  const route = new T.CatmullRomCurve3([
    [-6,40],[-4,10],[-3,-23],[0,-53],[3,-85],[3,-116],[0,-150]
  ].map(([x,z])=>new T.Vector3(x,-z*.035,z)),false,'catmullrom',.5);

  // Terrain and surface maps share one mip chain per sampler. Pack snow AO
  // and roughness together. No GPU copy of the source height tile is kept.
  function pixels(image,n) {
    const c=document.createElement('canvas');
    c.width=c.height=n;
    const g=c.getContext('2d');
    g.drawImage(image,0,0,n,n);
    return g.getImageData(0,0,n,n).data;
  }
  function texture(image,n=512) {
    const t=image instanceof Uint8Array ? new T.DataTexture(image,n,n) :
      new T.DataTexture(new Uint8Array(pixels(image,n).buffer),n,n);
    t.generateMipmaps=true;
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.minFilter=T.LinearMipMapLinearFilter;
    t.magFilter=T.LinearFilter;
    t.needsUpdate=true;
    return t;
  }
  const random=randomStream(701);
  const weather=new Uint8Array(256*256*4);
  for(let i=0;i<weather.length;i++) weather[i]=random()*256;
  const packed=new Uint8Array(pixels(ao,512).buffer), grit=pixels(rough,512);
  for(let i=0;i<packed.length;i+=4) packed[i+1]=grit[i];
  const field=mountain(pixels(dem,1024));
  const uniforms = {};
  for(const [name,value] of Object.entries({
    panorama:texture(panorama,768),rockTex:texture(rock,1024), rockBump:texture(normal), snowTex:texture(snow),
    iceBump:texture(ice), snowMask:texture(packed), noiseTex:texture(weather,256),
    heightTex:texture(field,1024), pineTex:texture(pines(random),512),
    fogRGB:scene.fog.color, ray:sun.position, lightRGB:sun.color, bounce:hemi.color,
    zenith:new T.Color(), shadeMatrix:new T.Matrix4(), shadowTex:null,
    daylight:0, clock:0, wind:0, motion:0, story:0, props:0, mist:0, exposure:0,
    bloom:0, retreat:0, drift:0, focus:0, shadowSpan:60, aspect:1, sunK:1, sunLow:0
  })) uniforms[name]={value};
  const set=(k,v)=>uniforms[k].value=v;
  function mesh(geometry,vertex,fragment) {
    const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
      vertexShader:common+vertex,fragmentShader:common+fragment});
    const m=new T.Mesh(geometry,mat);
    m.frustumCulled=false;
    scene.add(m);
    return m;
  }
  const sky=mesh(new T.PlaneGeometry(2,2),skyVert,skyFrag);
  sky.name='sky';
  sky.material.depthWrite=false;
  sky.renderOrder=-2;
  const range=mesh(new T.BufferGeometry(),rangeVert,rangeFrag);
  range.name='range';
  const ground=mesh(new T.PlaneGeometry(1,1,154,196),groundVert,groundFrag);
  ground.name='ground';
  const objects=mesh(details(T,random),objectVert,objectFrag);
  objects.name='objects';
  const plants=garden(T,mesh,uniforms,random);
  plants.name='plants';

  /* Photographs carried up the route and left where they were put down: a
     print under a stone at the treeline, one taped inside the tent at base
     camp, one half-buried in the ice at the glacier. The pictures are free
     stock from Wikimedia Commons, credited in meta/CREDITS.md. No portrait of
     her is used anywhere in this work. */
  const printTex=await Promise.all(['photo-treeline','photo-camp','photo-glacier'].map(async name=>{
    const image=new Image();
    image.src='/assets/terrain/'+name+'.webp';
    await image.decode();
    const t=new T.Texture(image);
    t.colorSpace=T.SRGBColorSpace;
    t.needsUpdate=true;
    return t;
  }));
  /* placed off the route's own shoulder, a few paces ahead of the camera at
     each of the three camps, so the print is in the frame as you arrive */
  /* a low ridge tent at base camp, so the print there is taped inside a door
     rather than standing in open grass */
  const tent=new T.Group();
  const canvasMat=new T.MeshBasicMaterial({color:0x33463a,fog:true,side:T.DoubleSide});
  const shell=new T.Mesh(new T.ConeGeometry(.95,1.0,4,1,true),canvasMat);
  shell.rotation.y=Math.PI/4;
  shell.position.set(-3.7,.0,34.5);
  const door=new T.Mesh(new T.PlaneGeometry(.78,.62),new T.MeshBasicMaterial({color:0x0b110d,fog:true}));
  door.position.set(-3.7,.3,34.02);
  door.rotation.y=.06;
  tent.add(shell,door);
  tent.name='tent';
  scene.add(tent);
  /* an ice mound on the glacier, with the print frozen into its crown: at this
     band the camera stands well above the ice, so a print lying on the surface
     sits below the frame and behind the seracs */
  const mound=new T.Mesh(new T.ConeGeometry(2.4,3.6,6,2,false),
    new T.MeshBasicMaterial({color:0xdfeaf2,fog:true}));
  mound.position.set(-2.6,-.2,-104);
  mound.rotation.y=.4;
  mound.name='mound';
  mound.visible=false;
  scene.add(mound);
  const prints=[[-1.8,.55,3.4,-.18,.5,.05,1.06,.82,1,0],
                [-3.7,.42,33.94,-.08,.36,.03,.78,.6,0,1],
                [-2.5,2.35,-103.4,-.62,.16,-.05,1.35,1.05,4,2]].map(([x,y,z,rx,ry,rz,w,h,band,tex])=>{
    const print=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:printTex[tex],fog:true}));
    print.position.set(x,y,z);
    print.rotation.set(rx,ry,rz);
    print.visible=false;
    print.name='print';
    const back=new T.Mesh(new T.PlaneGeometry(w*1.07,h*1.09),new T.MeshBasicMaterial({color:0x15120e,fog:true}));
    back.position.copy(print.position);
    back.rotation.copy(print.rotation);
    back.translateZ(-.014);
    back.visible=false;
    scene.add(print,back);
    return {print,back,band};
  });
  /* the prints and their textures arrive after the first frames; in a still
     page the loop has already parked, so ask for one more frame */
  last=0;
  kick();
  if(query.has('debug3d')) window.__world3d={scene,camera,uniforms,T,range,ground,objects,plants,sky};
  // One orthographic contact map. Only the solid props cast into it.
  const shadow=new T.WebGLRenderTarget(512,512);
  shadow.depthTexture=new T.DepthTexture(512,512,T.UnsignedShortType);
  const lamp=new T.OrthographicCamera(-30,30,30,-30,1,180);
  const caster=new T.Mesh(objects.geometry,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:common+objectVert,fragmentShader:common+shadowFrag}));
  caster.frustumCulled=false;
  const shadowScene=new T.Scene();
  shadowScene.add(caster);
  set('shadowTex',shadow.depthTexture);

  // One pass over the finished frame: a gentle foreground depth of field and
  // film grain. The scene renders into a target so the pass can read depth.
  const post=new T.WebGLRenderTarget(2,2,{depthBuffer:true});
  post.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType);
  const postUniforms={
    tDiffuse:{value:post.texture},tDepth:{value:post.depthTexture},
    resolution:{value:new T.Vector2(1,1)},cameraNear:{value:camera.near},
    cameraFar:{value:camera.far},focusZ:{value:22},grain:{value:.02},time:{value:0}
  };
  const postScene=new T.Scene(),postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:postUniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse,tDepth;
uniform vec2 resolution;
uniform float cameraNear,cameraFar,focusZ,grain,time;
varying vec2 vUv;
float linearDepth(float d){
  float z=d*2.-1.;
  return (2.*cameraNear*cameraFar)/(cameraFar+cameraNear-z*(cameraFar-cameraNear));
}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  float d=texture2D(tDepth,vUv).x;
  vec3 color=texture2D(tDiffuse,vUv).rgb;
  float z=linearDepth(d);
  /* only the first few metres soften: a landscape keeps its far detail */
  float coc=d>0.999999?0.:clamp((focusZ-z)/9.,0.,1.)*.55;
  if(coc>.01){
    vec2 px=vec2(1.)/resolution;
    vec3 sum=color;float w=1.;
    for(int i=0;i<10;i++){
      float a=float(i)*2.39996;
      float r=sqrt((float(i)+.5)/10.);
      sum+=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*r*coc*9.*px).rgb;
      w+=1.;
    }
    color=sum/w;
  }
  float l=dot(color,vec3(.299,.587,.114));
  color+=(hash(vUv*resolution+fract(time)*vec2(41.7,23.3))-.5)*grain*(.45+.55*(1.-l));
  gl_FragColor=vec4(color,1.);
}`})));

  let segments=0,quality=0,width=0,heightPx=0,tier=0,narrow=false,resizeTimer;
  let isVisible=true,covered=false,lost=false,raf=0,last=0,elapsed=0,failed=false;
  let avg=16,bad=0,good=0,recovered=false;
  const maxSegments=[96,128,192,256];
  function size() {
    const w=innerWidth;
    root.style.setProperty('--world-nav', (document.querySelector('.floatnav, .pnav')?.offsetHeight||0)+'px');
    tier=w<=480?0:w<=768?1:w<=1024?2:3;
    narrow=w<=760;
    width=canvas.clientWidth||w;
    heightPx=canvas.clientHeight||innerHeight;
    const step=Math.max(0,quality-tier);
    const seg=maxSegments[Math.max(0,tier-quality)];
    if(segments!==seg) {
      range.geometry.dispose();
      range.geometry=new T.PlaneGeometry(1,1,seg,seg);
      segments=seg;
    }
    plants.size(tier,step>0);
    const span=step>1?30:60;
    lamp.left=lamp.bottom=-span/2;
    lamp.top=lamp.right=span/2;
    lamp.updateProjectionMatrix();
    set('shadowSpan',span);
    const dpr=Math.max(.75,Math.min(devicePixelRatio,[1.25,1.35,1.5,1.6][tier])-.25*Math.max(0,step-2));
    renderer.setDrawingBufferSize(width,heightPx,dpr);
    const buffer=renderer.getDrawingBufferSize(new T.Vector2());
    post.setSize(buffer.x,buffer.y);
    postUniforms.resolution.value.set(buffer.x,buffer.y);
    camera.aspect=width/heightPx;
    set('aspect',camera.aspect);
    locate();
    last=0;
    kick();
  }
  function adapt(ms) {
    avg+=.08*(ms-avg);
    bad=avg>22?bad+1:0;
    good=avg<17.8?good+1:0;
    if(bad>=60 && quality<tier+2+Math.ceil((Math.min(devicePixelRatio,1.6)-.75)*4)) {
      ++quality;
    } else if(good>=180 && quality && !recovered) {
      recovered=true; --quality;
    } else return;
    good=bad=0;
    size();
  }
  // The legacy rail reports nine film beats. Give it a separate reading
  // outside the film so its observer and soundtrack keep their own clock.
  const rail=document.getElementById('rail');
  const ticks=rail.querySelectorAll('#rail-ticks i');
  const label=['RISHIGANGA VALLEY','FOREST','ALPINE MEADOW','ROCK & DUSK','GLACIER','SUMMIT RIDGE'];
  const metre=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
  let reading=-1;
  function readout(alt) {
    const camp=window.AltState?.camp?.();
    const m=Math.round(camp?camp.metres:alt);
    if(m===reading) return;
    reading=m;
    /* the camp's own band name, the same words as the pill on the left, so the
       rail and the pill always name the same band */
    let word=camp?.zone||null;
    if(!word) for(const s of section){
      if(m>=+s.dataset.alt-1){
        const txt=(s.querySelector('.camp__alt')?.textContent||'').trim();
        const part=txt.includes('·')?txt.split('·')[1].trim():txt;
        if(part) word=part;
      }
    }
    rail.dataset.metres=metre.format(m)+' M';
    rail.dataset.zone=word||label[BANDS_3D.findLastIndex(b=>m>=b.start)];
    rail.style.setProperty('--progress',(m/(TOP/100))+'%');
    section.forEach((s,i)=>{
      ticks[i].style.top=s.dataset.alt/70+'%';
      ticks[i].classList.toggle('reached',m>=+s.dataset.alt);
    });
  }
  let x=0,y=0,px=0,py=0;
  addEventListener('pointermove',e=>{
    if(tier<2||narrow||reduced.matches||touch.matches||still||e.pointerType!=='mouse') return;
    px=clamp(e.clientX/width)*16-8;
    py=clamp(e.clientY/heightPx)*16-8;
  },{passive:true});
  document.addEventListener('pointerleave',()=>{px=py=0});
  /* A phone in the hand is the controller: deviceorientation nudges the same
     parallax the mouse drives on a desktop. iOS grants it only from a gesture,
     so it is asked for on the first touch; where the sensor or the permission
     is missing this stays a no-op and the landscape holds still. */
  let tiltX=0,tiltY=0,tiltLive=false;
  function tiltRead(e){
    if(e.beta==null||e.gamma==null) return;
    tiltLive=true;
    tiltX=clamp(e.gamma/32)*2-1;
    tiltY=clamp((e.beta-40)/34)*2-1;
  }
  function tiltAsk(){
    const D=window.DeviceOrientationEvent;
    if(!D||!touch.matches||reduced.matches) return;
    if(typeof D.requestPermission==='function') {
      D.requestPermission().then(v=>{if(v==='granted')addEventListener('deviceorientation',tiltRead,true)}).catch(()=>{});
    } else addEventListener('deviceorientation',tiltRead,true);
  }
  for(const ev of ['pointerdown','touchstart']) addEventListener(ev,tiltAsk,{once:true,passive:true});
  const theme=()=>Number(root.classList.contains('light'));
  let day=theme(),from=day,to=day,themeTime=1;
  new MutationObserver(()=>{
    if(to===theme()) return;
    from=day; to=theme(); themeTime=0;
    kick();
  }).observe(root,{attributes:true,attributeFilter:['class']});
  /* The camera climbs to the camp the reader is on, not to a height
     interpolated between camps. The label, the rail and the scene then all
     name the same band by construction: the camp at the top of the page owns
     the altitude the camera eases to. */
  /* A band only comes fully on about 30 m past its own start: sitting exactly
     on the boundary leaves the shader halfway between two bands, which is how
     the label ended up naming a band the scene had not reached. Aim a little
     inside the band the camp names, so label, rail and scene agree. */
  const INSIDE=140;
  const altitude=()=>{
    const camp=window.AltState?.camp?.();
    const m=camp?camp.metres:(linked?+anchor.dataset.alt:window.AltState.alt());
    return m+(m<7000?INSIDE:0);
  };
  /* before app.js has painted its first frame the altitude reads 0, which is
     below the valley floor; hold at the floor so the route maths stays finite */
  let a=Math.max(BANDS_3D[0].start,altitude()),prior=a,sign=0,turn=.25,landing=.4,stopped=.6,flow=0,windTime=0;
  let pull=a>=7690?ease(7690,7790,a):0,settle=1.2;
  const point=new T.Vector3(),tangent=new T.Vector3(),tmp=new T.Vector3();
  function draw(dt) {
    const fixed=reduced.matches||still;
    const live=Math.max(BANDS_3D[0].start,resizing?a:altitude());
    readout(live);
    const target=reduced.matches&&!still ?
      (live>=7690?7790:[2066,2900,3700,4700,5900,7400][Math.max(0,BANDS_3D.findLastIndex(b=>live>=b.start))]) : live;
    const diff=target-prior;
    if(diff && sign && sign!==Math.sign(diff)) turn=0;
    if(diff) sign=Math.sign(diff);
    prior=target;
    turn+=dt; landing+=dt;
    const delta=target-a;
    if(Math.abs(delta)>90) landing=0;
    const step=Math.min(90,Math.abs(delta))*(.12+.88*ease(0,.25,turn))*
      (Math.abs(delta)>90?1:.35+.65*ease(0,.4,landing));
    a=fixed||Math.abs(delta)<.05?target:a+Math.sign(delta)*step;
    flow=mix(flow,Math.sign(diff),1-Math.exp(-dt/.6));
    stopped=diff||Math.abs(delta)>.1?0:stopped+dt;
    if(!fixed) elapsed+=dt;
    const time=fixed?0:elapsed;
    themeTime+=dt;
    day=mix(from,to,reduced.matches?1:ease(0,.6,themeTime));
    const i=BANDS_3D.reduce((idx,b,j)=>a>=b.start-300?j:idx,0);
    const next=BANDS_3D[i],prev=BANDS_3D[Math.max(0,i-1)];
    const d=a-next.start;
    const fog=ease(-300,-190,d),light=ease(-190,-75,d),surface=ease(-75,30,d);
    const objectsT=ease(30,135,d),air=ease(135,200,d);
    const f=ease(-300,200,d);
    const bloom=ease(7690,7790,a);
    if(bloom===0) settle=0;
    else if(stopped>.05) settle=Math.min(1.2,settle+dt);
    pull=fixed?bloom:pull+Math.sign(bloom-pull)*Math.min(dt/1.8,Math.abs(bloom-pull));
    const retreat=reduced.matches?0:pull<.5?4*pull**3:1-4*(1-pull)**3;
    const dusk=ease(4850,5650,a);
    function val(b,key) {
      let v=b[key];
      if(b.dusk?.[key]!=null) v=mix(v,b.dusk[key],dusk);
      if(b.bloom?.[key]!=null) v=mix(v,b.bloom[key],bloom);
      return v;
    }
    const get=(key,t=light)=>mix(val(prev,key),val(next,key),t);
    const index=t=>i?i-1+t:0;
    const story=index(surface), forest=1-Math.min(1,Math.abs(story-1));
    const col=(key,t)=>rgb(prev[key]).map((v,j)=>mix(v,rgb(next[key])[j],t));
    const night=rgb(0x0b1220);
    const sky0=solarNow(), sunEl=sky0.elev;
    const sinEl=Math.sin(sunEl*rad);
    /* how much of the sky the sun is actually lighting, and whether it is low
       enough to be golden. The theme only nudges this; the clock decides it. */
    const sunK=ease(-.07,.20,sinEl), sunLow=1-ease(.02,.34,sinEl);
    const dl=sunK*(.88+.12*day);
    scene.fog.color.setRGB(...col('day',fog).map((v,j)=>mix(night[j],v,dl)));
    scene.fog.density=get('fog',fog)*mix(1.08,1,dl)*(1+.42*(1-clamp(sunEl/26)));
    uniforms.zenith.value.setRGB(...col('sky',light).map((v,j)=>mix([.038,.075,.153][j],v,dl)));
    /* the shader's azimuth counts from +Z, which is the way the route leaves
       the valley, so the sun's compass bearing is turned round to meet it */
    const az=((sky0.az+180)%360)*rad,el=Math.max(-9,sunEl)*rad;
    sun.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
    sun.color.setRGB(...sunlight(sunTint(sunEl))).multiplyScalar(get('power')*sunStrength(sunEl)*mix(.72,1,dl));    hemi.color.setRGB(...rgb(0x9fc4e8)).lerp(tmpColor.setRGB(...rgb(0x9fae86)),forest*.65)
      .multiplyScalar(get('bounce')*mix(.65,1.32,dl));
    const velocity=get('wind',air);
    windTime+=fixed?0:dt*(velocity+ease(4,5,story)*5*ease(-1,1,Math.sin(time*.77)));
    set('mist',scene.fog.density); set('daylight',dl); set('clock',time);
    set('sunK',sunK); set('sunLow',sunLow);
    set('motion',index(air)); set('wind',windTime); set('story',story); set('props',index(objectsT));
    set('exposure',2**(get('ev')-.1*day)*(1.02+.42*sunK)); set('drift',fixed?0:flow);
    set('bloom',bloom*(fixed?1:1-.09*(1-ease(0,1.2,settle))));
    set('retreat',retreat);
    const knots=[2066,2900,3700,4700,5900,7100,7790];
    const k=Math.max(0,Math.min(5,knots.findLastIndex(h=>h<=a)));
    const u=(a-knots[k])/(knots[k+1]-knots[k]);
    const p=(k+(k===0?u*mix(.14,1,ease(0,.23,u)):u))/6;
    route.getPoint(p,point); route.getTangent(p,tangent);
    camera.position.copy(point);
    camera.position.y+=get('eye',f)+retreat*2.5;
    camera.position.z+=retreat*6;
    const pitch=get('pitch',f)-3.5*(1-Math.min(1,Math.abs(story-2)))+10*ease(7550,7720,a);
    const breath=.3*Math.sin(time*Math.PI*.1)*ease(.12,.6,stopped);
    camera.fov=get('fov',f)+[8,6,0,0][tier];
    camera.rotation.set((pitch+breath-9*retreat)*rad,Math.atan2(-tangent.x,-tangent.z)-.035+.074*(1-Math.min(1,Math.abs(story-5))),
      Math.sin(retreat*Math.PI)*rad*.6,'YXZ');
    const aimX=tiltLive?tiltX*7:px, aimY=tiltLive?tiltY*5:py;
    x=fixed||(tier<2&&!tiltLive)?0:mix(x,aimX,.08); y=fixed||(tier<2&&!tiltLive)?0:mix(y,aimY,.08);
    camera.setViewOffset(width,heightPx,x,y,width,heightPx);
    set('focus',Math.tan(camera.fov*.5*rad));
    tmp.copy(point);tmp.z-=10;
    lamp.position.copy(tmp).addScaledVector(sun.position,80);
    lamp.lookAt(tmp);lamp.updateMatrixWorld();
    uniforms.shadeMatrix.value.multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse);
    objects.geometry.userData.select(index(objectsT));
    renderer.setRenderTarget(shadow);
    renderer.render(shadowScene,lamp);
    renderer.setRenderTarget(post);
    const tentOn=Math.abs(a-BANDS_3D[0].start)<430;
    tent.visible=tentOn;
    const moundOn=Math.abs(a-BANDS_3D[4].start)<430;
    mound.visible=moundOn;
    if(moundOn) mound.material.color.setRGB(.8,.87,.94).multiplyScalar(.28+.85*clamp(dl+.2));
    if(tentOn) tent.children[0].material.color.setRGB(.2,.27,.23).multiplyScalar(.35+.95*clamp(dl+.24));
    for(const p of prints){
      const on=Math.abs(a-BANDS_3D[p.band].start)<430;
      p.print.visible=p.back.visible=on;
      if(on) p.print.material.color.setScalar(.34+.66*clamp(dl+.18));
    }
    plants.update(story,bloom);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    postUniforms.time.value=time;
    postUniforms.grain.value=.014+.024*(1-dl);
    renderer.render(postScene,postCamera);
    if(window.AltDev?.debug) window.__world={a,story,bloom,day,segments,quality,frames:renderer.info.render.frame,calls:renderer.info.render.calls+1};
  }
  const tmpColor=new T.Color();
  function frame(now) {
    raf=0;
    if(!active()) return;
    const ms=last?now-last:16.67;
    last=now;
    try { draw(Math.min(ms,50)/1000); }
    catch(e) { failed=true; console.warn('Terrain unavailable',e.message,(e.stack||'').split('\n').slice(0,4).join(' | ')); canvas.remove();fallback();return; }
    if(!canvas.classList.contains('is-on')) {
      stage.removeAttribute('data-terrain3d-off');
      stage.setAttribute('data-terrain3d-on','');
      root.classList.add('world');
      locate();
      canvas.classList.add('is-on');
    }
    if(!still&&!reduced.matches) adapt(ms);
    if(!reduced.matches&&(!still||themeTime<.6)) kick();
  }
  function active(){ return !failed && !lost && !document.hidden && isVisible && !covered; }
  function kick(){if(!raf && active()) raf=requestAnimationFrame(frame)}
  function resume(){ last=0; if(!active()){cancelAnimationFrame(raf);raf=0}else kick() }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;resume();canvas.classList.remove('is-on');fallback();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;root.classList.add('world');renderer.resetState();size();resume();
  });
  root.classList.add('world');
  stage.setAttribute('data-terrain3d','');
  stage.append(canvas);
  size();
  // Cache the section and fractional progress before a width change. On
  // rotation the browser may otherwise clamp the old pixel offset to the end.
  const stops=[...document.querySelectorAll('#climb>section')];
  const positions=()=>[...stops.map(el=>el.offsetTop),document.getElementById('climb').offsetHeight];
  let offsets=positions(),savedY=scrollY,viewport=innerWidth,resizing=false;
  const layout=new ResizeObserver(()=>{
    if(!resizing && viewport===innerWidth) {
      const fresh=positions();
      if(fresh.some((n,i)=>n!==offsets[i])) {
        offsets=fresh;
        locate();
        window.dispatchEvent(new Event('resize'));
      }
    }
  });
  stops.forEach(el=>layout.observe(el));
  document.fonts.ready.then(locate);
  addEventListener('load',locate);
  addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    if(viewport!==innerWidth) resizing=true;
    resizeTimer=setTimeout(()=>{
      if(resizing || width!==canvas.clientWidth||heightPx!==canvas.clientHeight||!touch.matches) size();
      if(resizing) {
        const i=Math.min(stops.length-1,offsets.findLastIndex(n=>n<=savedY));
        const t=(savedY-offsets[i])/Math.max(1,offsets[i+1]-offsets[i]);
        offsets=positions();
        viewport=innerWidth;
        resizing=false;
        if(!still)scrollTo({top:mix(offsets[i],offsets[i+1],clamp(t)),behavior:'instant'});
        window.dispatchEvent(new Event('resize'));
      }
    },touch.matches?180:75);
  });
  reduced.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  document.addEventListener('altitude:entered',resume);
  document.addEventListener('altitude:band',kick);
  let final=false;
  addEventListener('scroll',()=>{
    if(!resizing && viewport===innerWidth) savedY=scrollY;
    if(reduced.matches) requestAnimationFrame(()=>{
      readout(altitude());
      if(final!==(altitude()>=7690)){final=!final;kick()}
    });
  },{passive:true});
  new IntersectionObserver(([e])=>{isVisible=e.isIntersecting;resume()}).observe(canvas);
  const blockers=new Set();
  const io=new IntersectionObserver(entries=>{
    for(const e of entries) {
      if(e.target.id==='cine')root.classList.toggle('film-cover',e.intersectionRect.height>e.rootBounds.height*.45);
      if(e.intersectionRect.height>=e.rootBounds.height-1) blockers.add(e.target);
      else blockers.delete(e.target);
    }
    covered=blockers.size>0;
    resume();
  },{threshold:Array.from({length:101},(_,i)=>i/100)});
  document.querySelectorAll('#cine,#arcade,#easel,[data-platefilm]').forEach(el=>io.observe(el));
}

// One pass over the real DEM. Elevation, two signed derivatives and local
// occlusion go into a single RGBA texture; nothing here invents a mountain.
// One texel of this tile is about 41 m on the ground, so the derivatives are
// read over two texels of real relief rather than over synthetic noise.
function mountain(src) {
  const n=1024, h=new Float32Array(n*n), out=new Uint8Array(n*n*4);
  for(let j=0;j<n*n;j++) {
    const m=src[j*4]*256+src[j*4+1]+src[j*4+2]/256-32768;
    h[j]=clamp((m-DEM_FLOOR)/DEM_SPAN,0,1)*DEM_SCENE;
  }
  const at=(x,z)=>h[clamp(z,0,n-1)*n+clamp(x,0,n-1)];
  for(let z=0;z<n;z++) for(let x=0;x<n;x++) {
    const i=z*n+x, v=h[i];
    const slopeX=at(x+1,z)-at(x-1,z), slopeZ=at(x,z+1)-at(x,z-1);
    const cavity=4*v-at(x-1,z)-at(x+1,z)-at(x,z-1)-at(x,z+1);
    const broad=4*v-at(x-4,z)-at(x+4,z)-at(x,z-4)-at(x,z+4);
    out[i*4]=255*clamp(v/DEM_SCENE);
    out[i*4+1]=255*clamp(.5-slopeX/64);
    out[i*4+2]=255*clamp(.5+slopeZ/64);
    out[i*4+3]=255*clamp(.79+cavity*.011+broad*.0028);
  }
  return out;
}
const common=`
uniform sampler2D panorama,rockTex,rockBump,snowTex,iceBump,noiseTex,heightTex,pineTex,snowMask,shadowTex;
uniform mat4 shadeMatrix;
uniform vec3 fogRGB,ray,lightRGB,bounce,zenith;
uniform float daylight,clock,story,props,wind,motion,mist,exposure,bloom,retreat,drift,focus,shadowSpan,aspect,sunK,sunLow;
varying vec3 P;
varying vec2 U;
#define DEM_FLOOR 2066.
#define DEM_TOP 7790.
#define DEM_EXAG 0.419288
// The height texture stores (elevation - valley floor) / relief, so this is
// the one place the real metres come back out of it.
float demY(float r){return clamp(r,0.,1.)*2400.;}
float demAlt(float r){return DEM_FLOOR+clamp(r,0.,1.)*(DEM_TOP-DEM_FLOOR);}
float band(float key){return max(0.,1.-abs(story-key));}
float weight(float key){return max(0.,1.-abs(props-key));}
float noise2(vec2 q){return texture2D(noiseTex,q/256.).r;}
float cloud(vec2 q){
  return .49*noise2(q)+.26*noise2(q*2.07)+.15*noise2(q*4.25)+.07*noise2(q*8.5)+.03*noise2(q*17.);
}
float path(float z){return -2.1-z*.052+1.2*sin(z*.087);}
float floorY(vec2 p) {
  float x=p.x,z=p.y,side=abs(x-path(z)),r=band(5.);
  float roll=.38*sin(.37*x+.13*z)+.53*cos(.23*z-.15*x)+.15*sin(.94*x-.38*z);
  float h=roll*smoothstep(1.,8.,side);
  h+=band(1.)*.03*sin(x*3.+sin(z*4.))*cos(z*2.);
  float ledge=max(0.,abs(x-.6*cos(z*.34)-.066*(z+150.))-.6-bloom*(7.2+.8*cos(z*.93)));
  float crack=smoothstep(.6,1.25,abs(x-3.))*(1.-smoothstep(.24,1.,abs(sin(.34*x+.53*z)+.18*cos(1.3*x))));
  h+=band(3.)*(smoothstep(5.,12.,x-3.)*3.6-smoothstep(2.,8.,-x)*3.0);
  /* broken stone, not a slope with stripes on it: three octaves of ridged
     noise stack ledges of different sizes, so the silhouette steps */
  if(band(3.)>.01){
    vec2 q=vec2(x,z);
    float ledges=1.9*(1.-abs(noise2(q*.51)*2.-1.))
                +.85*(1.-abs(noise2(q*1.63+7.)*2.-1.))
                +.38*(1.-abs(noise2(q*4.7+31.)*2.-1.));
    h+=band(3.)*ledges*smoothstep(1.2,6.5,side);
  }
  h+=band(4.)*(.05*sin(x*1.6+z*2.8+sin(x*1.6+z*.42)*1.9)+.025*cos(z*4.2+x*2.9)-2.5*crack*smoothstep(3.,6.,abs(x-3.)));
  h=mix(h,-pow(ledge,1.14)*.72+.025*sin(z*3.+x*4.)-smoothstep(4.,25.,-150.-z)*28.,r);
  h+=bloom*.37*sin(.88*x+.42*z)*cos(z*.74);
  return h-.035*z;
}
vec3 haze(vec3 color,float d,float density){
  float f=d*density;
  vec3 air=mix(fogRGB,vec3(.26,.35,.49),.55*(1.-daylight));
  air+=band(3.)*vec3(.67,.29,.125)*(.55+.45*daylight);
  return mix(color,air,1.-exp(-f*f));
}
float contact(vec3 pos) {
  vec3 p=(shadeMatrix*vec4(pos,1.)).xyz*.5+.5;
  vec2 uv=p.xy;
  float shade=step(texture2D(shadowTex,uv).x+.00065,p.z);
  return 1.-shade*(1.-smoothstep(.39,.499,max(abs(uv.x-.5),abs(uv.y-.5))));
}
vec3 lit(vec3 albedo,vec3 N,float shadow) {
  float l=max(0.,dot(N,ray));
  return albedo*(bounce*(.86+.14*N.y)+lightRGB*(.085+1.12*l*shadow))*exposure;
}
`;
const skyVert=`
void main(){
  U=position.xy;
  P=vec3(U*vec2(aspect,1.)*focus,-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,1.,1.);
}`;
const skyFrag=`
void main(){
  vec3 dir=normalize(P);
  float h=max(0.,dir.y);
  /* the warm sky is the sun's height, not a band of the scroll */
  float golden=clamp((.16+.84*sunLow)*sunK+band(0.)*.2+band(5.)*.28,0.,1.);
  float dusk=sunLow*sunK;
  vec3 horizon=mix(fogRGB,vec3(.46,.56,.7),.58*(1.-daylight));
  vec3 peach=mix(vec3(.99,.54,.32),vec3(1.,.78,.55),daylight);
  horizon=mix(horizon,peach,.76*golden);
  vec3 color=mix(horizon,zenith,1.-exp(-h*(2.97+dusk*.5)));
  vec2 q=dir.xz/(.14+h)*vec2(1.6,4.)+vec2(clock*.008,0.);
  float n=cloud(q);
  float veil=smoothstep(.48,.76,n+.08*dusk)*smoothstep(.015,.24,h);
  color=mix(color,mix(horizon,vec3(1.),daylight*.48),veil*(.32+.5*daylight));
  float rim=pow(max(0.,dot(dir,ray)),12.);
  color+=rim*lightRGB*(.23+.12*golden);
  color+=smoothstep(.99986,.99993,dot(dir,ray))*lightRGB;
  // Three ranges beyond the local field. Angular profiles keep the
  // 60 km horizon within the near mesh's depth precision.
  for (int i=0;i<3;i++) {
    float j=float(i);
    float km=i==0?60.:i==1?28.:12.;
    float u=atan(dir.x,-dir.z)+cameraPosition.x/(1000.*km);
    float ridge=cloud(vec2(11.*u,31.*j+5.))*.119+.011*noise2(vec2(u*110.,j*65.));
    float y=ridge-.065-j*.042+.023*sin(7.*u+2.*j);
    vec3 tint=mix(vec3(.175,.25,.38),vec3(.38,.53,.69),daylight);
    color=mix(color,mix(tint,horizon,km/86.+.32*smoothstep(.04,.55,-dir.y)),band(5.)*(1.-smoothstep(y-.002,y+.001,dir.y)));
  }
  // Composite the portfolio's own remote snow line behind the DEM.
  // The blue channel separates the mountain from its original pink sky.
  float angle=atan(dir.x,-dir.z);
  vec2 vista=vec2(.5+angle*.405,.49-dir.y*.94-.12*band(3.)-.04*band(0.));
  vec3 distant=texture2D(panorama,vec2(clamp(vista.x,.003,.997),clamp(vista.y,.005,.995))).rgb;
  float cover=smoothstep(-.043,.063,distant.b-distant.r)*smoothstep(.19,.27,vista.y);
  vec3 alps=distant*mix(.61,1.37,daylight)+horizon*(.07+.15*daylight);
  alps=mix(alps,vec3(.32,.16,.16)+distant*.49,band(3.));
  color=mix(color,alps,cover*(1.-band(1.)-band(5.)));
  color=mix(color,mix(vec3(.37,.47,.46),vec3(.94,.97,.77),daylight),band(1.)*(1.-smoothstep(.04,.6,h)));
  float disk=length((dir.xy-vec2(.31,.24))*vec2(1.,10.));
  color=mix(color,peach,dusk*.36*(1.-smoothstep(.11,.29,disk+.035*noise2(q+clock*.000145))));
  gl_FragColor=vec4(color,1.);
}`;
const rangeVert=`
void main(){
  /* the tile is about 42 km across; its summit pixel is at (0.579, 0.39).
     The plane reads a 19 km window round that, so Nanda Devi fills the view
     instead of being one more ridge on a distant horizon. */
  U=vec2(.56,.44)+(uv-.5)*.46;
  float h=demY(texture2D(heightTex,U).r);
  h+=smoothstep(1500.,2300.,h)*14.*(noise2(uv*43.)-.5);
  float rise=band(5.);
  P=vec3((uv.x-.5)*5200.,h-1350.-band(2.)*140.-band(4.)*190.-rise*1320.,-uv.y*5200.-810.);
  P.x+=420.*band(2.)-500.*band(4.);
  P.z-=620.*band(2.);
  P.y-=(1.-smoothstep(.0,.155,uv.y))*1180.;
  P.y-=75.+band(3.)*260.+band(1.)*690.-rise*175.-band(4.)*390.-band(2.)*150.;
  P.z-=410.+band(4.)*210.;
  P.x-=140.;
  P.y-=rise*7000.;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const rangeFrag=`
void main(){
  vec4 m=texture2D(heightTex,U);
  vec3 N=normalize(vec3((m.g-.5)*4.,1.,(m.b-.5)*4.));
  vec2 uv=vec2(P.x+.23*P.z,P.z-P.y*.45)/240.;
  vec3 scan=texture2D(rockTex,uv).rgb;
  vec3 fine=texture2D(rockBump,uv*.61).xyz-.5;
  N=normalize(N+fine.xzy*.89);
  float dist=length(P-cameraPosition);
  float h=demY(m.r)-90.;
  float alt=demAlt(m.r);
  /* snow holds on the flats above the glacier line and slides off the steep
     faces, which is what leaves the massif's rock ribs showing through */
  float snow=smoothstep(.5,.84,N.y*.72+.26*m.a+.2*scan.r+
    (alt-5500.)*.00052+.08*band(2.)+.34*band(4.)+.1*N.z-.52);
  vec3 base=mix(scan*vec3(.74,.8,.88),vec3(.86,.91,.97),snow);
  N=normalize(N+vec3(.06,.035,.01)*(noise2(U*570.)-.5));
  float sun=smoothstep(-.03,.25,dot(N,ray)-.52*(1.-m.a));
  vec3 color=lit(base,N,sun)*(.31+.74*m.a)*(.95-.2*band(2.));
  color+=vec3(.055,.086,.142)*(1.-sun);
  color=haze(color,dist,mist*(.7-.22*band(3.)));
  float cloudBank=cloud(vec2(P.x*.0014+clock*.001,P.y*.008+P.z*.001));
  float layer=1.-smoothstep(-400.,260.,P.y-480.*(cloudBank-.38)-band(3.)*210.);
  vec3 vapor=mix(vec3(.23,.32,.43),fogRGB,daylight);
  vapor+=vec3(.69,.27,.105)*band(3.)*.7;
  color=mix(color,vapor*(.81+.27*cloudBank),layer*.8);
  color=mix(color,vec3(.37,.47,.56)*(.48+daylight*.61),.78*band(5.));
  color=mix(color,vec3(.29,.42,.38)*(.47+daylight*.74),.93*band(1.));
  gl_FragColor=vec4(color,1.);
}`;
const groundVert=`
void main(){
  U=uv;
  float dx=position.x*2.;
  float z=-uv.y*105.+1.;
  float x=dx*(11.+abs(z)*1.6);
  vec2 p=vec2(cameraPosition.x+x,cameraPosition.z+z);
  P=vec3(p.x,floorY(p),p.y);
  P.y-=smoothstep(.6,1.,uv.y)*(15.-band(1.)*15.);
  P.y-=smoothstep(.86,1.,abs(dx))*band(5.)*62.;
  P.y-=band(5.)*smoothstep(.0,.13,abs(dx))*(1.-smoothstep(0.,.02,uv.y))*38.;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const groundFrag=`
void main(){
  vec2 p=P.xz;
  float dist=length(P-cameraPosition);
  float forest=band(1.),meadow=band(2.),dusk=band(3.),ice=band(4.),ridge=band(5.);
  vec2 dx=vec2(.18,0.);
  vec3 N=normalize(vec3(floorY(p-dx)-floorY(p+dx),.36,floorY(p-dx.yx)-floorY(p+dx.yx)));
  if(N.y<0.) N=-N;
  vec2 uv=p*.23+P.y*vec2(.05,-.13);
  vec3 scan=texture2D(rockTex,uv).rgb;
  vec3 large=texture2D(rockTex,mat2(.16,.12,-.12,.16)*uv).rgb;
  float fleck=cloud(p*.37);
  vec3 rock=scan*(.67+large*.85);
  vec3 turf=mix(vec3(.15,.22,.095),vec3(.69,.61,.24),fleck);
  turf=mix(turf,vec3(.55,.4,.22),forest*.85)*(.42+rock*1.2);
  float lane=abs(p.x-path(p.y))+.57*(scan.r-.5)+.47*(fleck-.5);
  float trail=(1.-smoothstep(.45,1.1,lane))*smoothstep(.05,.4,fleck);
  float soil=max(trail*.86,1.-smoothstep(.75,.87,N.y));
  vec3 base=mix(turf,rock*vec3(1.2,1.,.72),soil);
  base=mix(base,rock*vec3(.94,.78,.65),dusk);
  vec2 frost=uv*vec2(.55,1.8);
  vec3 snow=texture2D(snowTex,frost).rgb;
  vec2 mask=texture2D(snowMask,frost*.52).rg;
  float crust=smoothstep(.52,.84,N.y+.3*(fleck-.5)+.1*scan.r);
  float depth=max(0.,-P.y-.035*P.z);
  snow=mix(snow*vec3(1.,1.11,1.19),vec3(.025,.19,.31),smoothstep(.08,1.6,depth)*ice);
  float boot=length(vec2((abs(p.x-3.+.36*sin(.5*p.y))-.17)*1.7,mod(p.y+.36*step(3.,p.x),.72)-.36));
  snow*=1.-ice*.19*(1.-smoothstep(.11,.18,boot));
  base=mix(base,snow*mask.r,ice+ridge*crust+dusk*.16*smoothstep(.65,.76,fleck));
  base=mix(base,turf,bloom*.87*smoothstep(.28,.49,fleck));
  vec3 bump=mix(texture2D(rockBump,uv).xyz,texture2D(iceBump,frost).xyz,ice+ridge)-.5;
  vec3 grain=texture2D(rockBump,uv*3.7+vec2(.3,.7)).xyz-.5;
  N=normalize(N+vec3(bump.x,0.,bump.y)*.95+vec3(grain.x,0.,grain.y)*.42*(1.-ice));
  /* the scan's own dark seams become creases rather than a flat colour */
  float crease=smoothstep(.28,.62,1.-(scan.r*.6+large.r*.4));
  base*=1.-.42*crease*(1.-ice-ridge);
  float shadow=contact(P);
  float drifting=noise2(p*.089+clock*.00178);
  float dappling=mix(.51,1.,smoothstep(.46,.74,noise2(p*.46)+.16*fleck));
  shadow*=mix(.74+.26*drifting,dappling,forest);
  vec3 color=lit(base,N,shadow)+base*(.22*forest+.08+.29*band(0.)+.2*dusk);
  color+=.11*vec3(1.,.52,.22)*dusk*max(0.,N.y);
  color+=ice*.6*shadow*lightRGB*pow(max(0.,dot(N,normalize(ray+normalize(cameraPosition-P)))),mix(22.,78.,mask.g));
  color+=ridge*vec3(.13,.15,.19)*crust;
  vec3 vapour=mix(vec3(.24,.34,.36),vec3(.79,.84,.68),daylight);
  float shafts=.5+.5*sin(p.x*1.9-p.y*.74+fleck*2.);
  color+=forest*vec3(.36,.32,.17)*fleck*shafts;
  color=mix(color,vapour,forest*smoothstep(3.,43.,dist)*.94);
  gl_FragColor=vec4(haze(color,dist,mist),1.);
}`;

// Generate one dense spruce silhouette. Interrupted boughs leave gaps for
// skylight, and the same alpha test is used in the shadow pass.
function pines(random) {
  const c=document.createElement('canvas');
  c.width=c.height=512;
  const g=c.getContext('2d');
  function branch(x,y,dx,dy,w,lum) {
    g.strokeStyle='rgb('+lum+','+lum+','+lum+')';
    g.lineWidth=w;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.stroke();
  }
  branch(256,0,0,512,6,92);
  for(let i=0;i<225;i++){
    const y=random()*390,side=random()<.5?-1:1;
    const length=(.13+.87*random())*(18+y*.55);
    const lum=72+random()*127;
    for(let j=0;j<length;j+=1.7){
      const u=j/length;
      const x=256+j*side;
      const base=y+(.35*u+.17*Math.sin(3*u))*length;
      branch(x,base,side*12,-8+random()*32,2+random()*4,lum+random()*35);
      branch(x,base+4,side*15,random()*36,1,lum);
    }
  }
  return new Uint8Array(g.getImageData(0,0,512,512).data.buffer);
}
function details(T,r) {
  // One indexed batch. Each vertex carries its own biome and ground anchor.
  const pos=[],tag=[],normal=[],tex=[],idx=[];
  const geometry=new T.BufferGeometry();
  const batches=Array.from({length:6},()=>[]);
  const sphere=new T.SphereGeometry(1,10,7);
  function vertex(x,y,z,nx,ny,nz,kind,biome,shade,u=0,v=0){
    pos.push(x,y,z);normal.push(nx,ny,nz);tag.push(kind,biome,shade);tex.push(u,v);
  }
  function block(x,z,w,h,l,b,y=0,type=0) {
    const start=pos.length/3;
    const p=sphere.attributes.position;
    const shift=r()-.5,seed=r()*6;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),v=p.getY(i),c=p.getZ(i);
      const s=1+.11*Math.sin(a*5+c*4+seed)+.09*Math.cos(v*9+seed);
      const round=t=>Math.sign(t)*Math.abs(t)**.58*s;
      vertex(x+w*(round(a)+shift*v*.4),y+h*round(v),z+l*round(c),a,v,c,type,b,.94+.06*Math.sin(seed));
    }
    for(const j of sphere.index.array) idx.push(start+j);
  }
  function strip(x,y,z,X,Y,Z,radius,b,type) {
    const start=pos.length/3;
    const axis=new T.Vector3(X-x,Y-y,Z-z).normalize();
    const a=new T.Vector3(0,0,1);
    if(Math.abs(axis.z)>.94) a.set(1,0,0);
    a.cross(axis).normalize();
    const c=a.clone().cross(axis);
    for(let k=0;k<=8;k++) {
      const angle=k*Math.PI/4,n=a.clone().multiplyScalar(Math.cos(angle)).addScaledVector(c,Math.sin(angle));
      for(let j=0;j<2;j++){
        const t=radius*(type===2?1-j*.55:1);
        vertex(mix(x,X,j)+n.x*t,mix(y,Y,j)+n.y*t,mix(z,Z,j)+n.z*t,n.x,n.y,n.z,type,b,.8+.2*r());
      }
      const q=start+k*2;
      if(k) idx.push(q-2,q-1,q,q-1,q,q+1);
    }
  }
  function card(x,y,z,w,h,type,b,shade) {
    const start=pos.length/3;
    for(const u of [0,1]) for(const v of [0,1])
      vertex(x+(u-.5)*w,y+h*v,z,0,0,1,type,b,shade,u,v);
    idx.push(start,start+1,start+2,start+1,start+2,start+3);
  }
  for(let i=0;i<360;i++) {
    const z=14-r()*105,x=-3.8+(i%2?1:-1)*(4.5+r()*(19+Math.abs(z)*.63));
    const h=9+r()*15;
    if(i<220) strip(x,-1,z,x+.4*r(),h,z,.18+.27*r(),1,2);
    card(x,h*.28,z,4+r()*4,h*.72,1,1,.58+.58*r());
  }
  for(let i=0;i<42;i++) {
    const x=(i%2?-1:1)*(4.75+r()*5.)-4,z=8-i*1.32;
    strip(x,-.42,z,x+.46,17,z,.2+r()*.21,1,2);
    card(x,2.8,z,6+r()*3,15,1,1,.76+r()*.18);
    card(x,-.08,z,3+r()*1.8,2+r()*2,1,1,.8);
  }
  for(let i=0;i<28;i++) {
    const z=4-i*1.61,x=-4.2+Math.sin(i)*2.2;
    strip(x,-.05,z,x+1.4,.11,z+.45,.08,1,2);
    strip(x+1.4,.11,z+.45,x+2.7,-.04,z+.23,.08,1,2);
  }
  block(-10,28,1.1,1.4,1.2,0);
  for(const [b,cx,cz] of [[0,-6,40],[2,-3,-23],[3,0,-53],[5,0,-150]]) {
    for(let i=0;i<185;i++){
      const x=cx+(r()-.5)*30,z=cz+(r()-.7)*46;
      const w=(.03+r()**5*(b===3?1.65:.61))*(Math.abs(x-cx)<2?.13:1);
      block(x,z,w,w*(.3+r()),w*.78,b);
    }
    if(b===0||b===5)continue;
    for(let j=0;j<6;j++) {
      const w=.46-.055*j;
      block(cx+2.35+r()*.1,cz-6.4,w,.15-j*.011,w*.8,b,j*(.28-j*.012));
    }
  }
  for(let j=0;j<40;j++) {
    block(18+r()*8,-43-j*1.53,3,6+r()*9,4,3,-1.5);
    const z=-40-j*1.35;
    if(!(j%4))strip(-1.2,-.3,z,-1.2,1.03,z,.044,3,4);
    const y=t=>.94-.23*Math.sin((t%4)*Math.PI*.25);
    strip(-1.2,y(j),z,-1.2,y(j+1),z-1.35,.025,3,3);
  }
  for(let i=0;i<140;i++) {
    const z=-157-r()*52;
    block((r()-.5)*165,z,2+r()*4,2+r()*12,3,4,0,5);
  }
  strip(2.9,-.2,-155,2.9,3.5,-155,.044,5,4);
  for(let j=0;j<18;j++)card(2.9+(j+.5)*.085,2.59,-155,.087,.86,6,5,j);
  for(let j=0;j<84;j++)card(r()*24-12,r()*3,-r()*18,.04,.006,7,4,0.);
  for(let j=0;j<2;j++)card((j-.5)*1.45,74,-300,1.46,.14,8,0,j);
  for(const [name,v,n] of [['position',pos,3],['normal',normal,3],['info',tag,3],['uv',tex,2]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(v,n));
  // Sort the indices once so the lit and shadow passes issue only the
  // contiguous span for the two biomes that can be visible together.
  for(let i=0;i<idx.length;i+=3){
    const j=idx[i]*3;
    const first=tag[j]===7?3:tag[j+1];
    batches[first].push(idx[i],idx[i+1],idx[i+2]);
    if(tag[j]===7) for(let b=4;b<=5;b++) batches[b].push(idx[i],idx[i+1],idx[i+2]);
  }
  const ends=[0];
  for(const group of batches)ends.push(ends.at(-1)+group.length);
  geometry.setIndex(batches.flat());
  geometry.userData.select=value=>{
    const begin=ends[Math.floor(value)];
    geometry.setDrawRange(begin,ends[Math.ceil(value)+1]-begin);
  };
  sphere.dispose();
  return geometry;
}
const objectVert=`
attribute vec3 info;
varying vec3 K,N;
void main(){
  K=info;N=normal;U=uv;
  float t=info.x;
  float s=weight(info.y);
  P=position;
  if(t==7.){
    s=smoothstep(2.7,3.3,motion);
    float lengthX=.032;
    P.x=mod(P.x-(uv.x-.5)*(.04+K.z*.17)+wind+drift*.35,24.)-12.+(uv.x-.5)*lengthX;
    P.z-=3.;
    P+=cameraPosition-vec3(0.,1.4,0.);
  } else if(t==8.){
    P.x+=mod(clock,25.)*30.-360.;
    P.y+=abs(position.x)*(.34+sin(clock*6.)*.24);
  } else {
    P.y*=s;
    if(t==6.){
      float u=(info.z+uv.x)/18.;
      P.z+=.22*sin(u*9.-clock*3.)*u;
      P.y+=u*(.055*sin(clock*4.+u*6.)-.15);
    }
    P.y+=floorY(t==6.?vec2(2.9,-155.):P.xz);
  }
  gl_Position=s<.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const shadowFrag=`
varying vec3 K,N;
void main(){
  if(K.x>=7.||(K.x==1.&&texture2D(pineTex,vec2(U.x,1.-U.y)).a<.45))discard;
  gl_FragColor=vec4(1.);
}`;
const objectFrag=`
varying vec3 K,N;
void main(){
  vec3 n=normalize(N);
  float dist=length(cameraPosition-P);
  float t=K.x;
  vec2 uv=vec2(P.x+.7*P.z,P.y+.28*P.z)*.32;
  vec3 color;
  if(t==1.){
    vec4 pine=texture2D(pineTex,vec2(U.x,1.-U.y));
    if(pine.a<.43)discard;
    color=vec3(.12,.21,.125)*(.38+pine.r)*K.z*(.72+daylight*.58);
  } else if(t==7.)color=mix(fogRGB,vec3(.83,.87,.9),.45);
  else if(t==8.)color=vec3(.06,.07,.08);
  else {
    vec3 tex=texture2D(rockTex,uv).rgb;
    n=normalize(n+(t==5.?.42:.68)*(texture2D(t==5.?iceBump:rockBump,uv).xyz-.5));
    vec3 base=tex*K.z;
    if(t==2.)base=texture2D(rockTex,uv*vec2(4.,.36)).rgb*vec3(.81,.55,.34);
    if(t==3.||t==6.)base=vec3(1.,.245,.043);
    if(t==4.)base=vec3(.32,.34,.33);
    if(t==5.)base=mix(vec3(.16,.42,.68),vec3(.93,.97,1.),smoothstep(-.25,.78,n.y+tex.x*.46));
    if(t==0.)base=mix(base,vec3(.93,.93,.97),band(5.)*smoothstep(.56,.89,n.y));
    color=lit(base,n,.84)+base*(.12+band(3.)*.21);
    if(t==0.){
      float seam=noise2(uv*2.+tex.r);
      float wet=smoothstep(.62,.83,noise2(uv*vec2(6.,.35)));
      color*=.8+.48*seam-.19*wet;
      color+=vec3(.24,.106,.047)*band(3.)*max(.0,-n.x)*(.4+tex.r);
      color+=band(3.)*vec3(.09,.099,.046)*smoothstep(.68,.89,seam);
    }
    if(t==5.){
      /* ice, not stone: bright body, deep blue in the shadowed faces, a wet
         specular that catches the sun, light bleeding through thin edges */
      vec3 V=normalize(cameraPosition-P);
      float rim=pow(1.-abs(dot(n,V)),2.2);
      vec3 body=mix(vec3(.20,.46,.74),vec3(.90,.96,1.),smoothstep(-.3,.85,n.y+tex.x*.4));
      color=lit(body,n,.92)+body*(.10+band(4.)*.16);
      color=mix(color,vec3(.16,.36,.62),smoothstep(.15,-.65,n.y)*(.55+.45*daylight));
      vec3 H=normalize(V+ray);
      float spec=pow(max(0.,dot(n,H)),42.)*(.55+.75*daylight);
      color+=vec3(.82,.93,1.)*spec*1.35;
      color+=rim*vec3(.34,.52,.70)*(.40+.60*daylight)*band(4.);
      color=mix(color,vec3(.66,.82,.96),rim*.34*band(4.));
    }
    if(t==3.||t==6.)color=base*(.84+.12*sin(K.z*.55-clock*3.));
  }
  if(K.y==1.){
    float fog=1.-exp(-dist*(.036+.016*noise2(P.xz*.07+clock*.021)));
    float shaft=exp(-abs(P.x+P.y*.7+3.)*.19);
    vec3 air=mix(vec3(.41,.51,.48),vec3(.81,.86,.73),daylight);
    color=mix(color,air*(.83+.29*shaft),fog);
    color+=air*.12*exp(-abs(P.x-.53*P.y+4.));
  }
  gl_FragColor=vec4(haze(color,dist,mist),1.);
}`;
boot().catch(err=>{console.warn('Mountain fallback',err);fallback()});
