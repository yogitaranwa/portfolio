// The first triangle is a tapered blade or stem. Five separate curved
// petal fans share the stem tip, with their planes tilted toward the sky.
export function garden(T,mesh,uniforms,random) {
  const geometry=new T.InstancedBufferGeometry();
  const verts=[-.055,0,0,.055,0,0,0,1,0];
  for(let j=0;j<5;j++) {
    const point=(turn,r)=>[r*Math.cos(turn),1+r*Math.sin(turn),r*.32];
    for(let i=-2;i<2;i++){
      const petal=k=>point(j*Math.PI*.4+k*.29,(Math.abs(k)===2?.26:.43));
      verts.push(0,1,.04,...petal(i),...petal(i+1));
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  const count=15200,seeds=new Float32Array(count*4);
  for(let i=0;i<seeds.length;i++)seeds[i]=random();
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  uniforms.ratio={value:0};
  const bed=mesh(geometry,`
    attribute vec4 seed;
    uniform float ratio;
    varying vec3 pigment;
    void main(){
      float peak=band(5.);
      float alpine=band(2.);
      float grove=band(1.);
      float sprout=peak*bloom;
      bool flower=float(gl_InstanceID)>=ratio;
      bool petal=gl_VertexID>=3;
      if((petal&&!flower)||(flower&&sprout+alpine<.002)){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      vec2 center=vec2(-6.,40.)*band(0.)+vec2(-4.,10.)*grove+vec2(-3.,-23.)*alpine;
      vec2 p=center+(seed.xy-vec2(.5,.66))*vec2(23.,36.);
      float h=.12+seed.z*.23;
      if(seed.w<.38){
        float cluster=floor(seed.w*8.);
        p=center+vec2(cluster*3.15-2.85,-6.-.7*sin(cluster*5.))+2.25*(seed.xy-.5);
      }
      float inside=abs(p.x-path(p.y));
      float size=(weight(0.)+weight(2.)+.75*weight(1.))*smoothstep(.52,1.35,inside);
      float fleck=noise2(p*.55);
      size*=.48+fleck;
      if(flower)size=weight(2.)*smoothstep(.46,.64,fleck)*smoothstep(.9,1.5,inside);
      if(peak>.0) {
        float d=5.8+seed.y*4.3;
        p=vec2((seed.x-.5)*min(12.,d*aspect*1.48),-144.-d);
        h=.06+.06*seed.z;
        size=smoothstep(seed.w*.52,.52+seed.w*.48,sprout);
      }
      if(size<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
      float phase=mix(wind*6.283,clock*2.199,peak)+p.y*1.88+p.x*.72;
      float sway=sin(phase)*(.7+.3*cos(phase*.42+seed.w));
      float tilt=(seed.w-.5)*.9;
      float v=min(position.y,1.);
      vec3 offset=position*h;
      offset.x+=v*v*(tilt*h+sway*mix(.03,.05,peak));
      offset.z+=v*v*(seed.x-.5)*h;
      if(flower)offset.x-=v*v*tilt*h*.76;
      if(petal)offset.z+=.19*h*(position.y-1.);
      P=vec3(p.x,floorY(p)-.012,p.y)+offset*size;
      float shade=.6+.5*seed.w;
      vec3 leaf=mix(vec3(.095,.19,.055),vec3(.75,.69,.23),seed.z*.74+fleck*.26);
      pigment=leaf*1.29*shade*(.34+.83*v);
      pigment+=vec3(.14,.22,.066)*grove;
      if(petal) {
        vec3 pink=mix(vec3(.94,.27,.27),vec3(1.,.76,.62),seed.z);
        pigment=seed.w<.35?pink:(seed.w<.67?vec3(1.,.73,.14):vec3(1.,.96,.82));
        pigment*=.92+.28*position.x;
      }
      pigment*=bounce+lightRGB*(.54+seed.z*.36)+.12+sprout*.37;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      if(peak>.0){
        vec4 anchor=projectionMatrix*viewMatrix*vec4(p.x,floorY(p),p.y,1.);
        if(anchor.y>-.615*anchor.w)gl_Position=vec4(2.,2.,2.,1.);
      }
    }`,`
    varying vec3 pigment;
    void main(){gl_FragColor=vec4(pigment*(.69+.31*contact(P)),1.);}
  `);
  return {
    size(tier,half){
      const scale=half?.5:1;
      const blades=[700,4000,12000,12000][tier]*scale;
      geometry.instanceCount=blades+[700,1400,3200,3200][tier]*scale;
      uniforms.ratio.value=blades;
    },
    update(story,bloom){
      bed.visible=story<3||bloom>0;
      geometry.setDrawRange(0,story<=1?3:verts.length/3);
    }
  };
}
