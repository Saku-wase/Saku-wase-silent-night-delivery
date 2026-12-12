// Renders the scene at 512x288 and grades it: sepia x "islands of light in deep black" (style ⑥).
import * as THREE from 'three';
import { slotK } from './lampstate.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

export const RES_W = 960, RES_H = 540;

const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const FS = `
precision highp float;
uniform sampler2D tDiffuse;uniform sampler2D tDepth;uniform float cn;uniform float cf;uniform vec2 res;uniform float time;
uniform mat4 invProj;uniform mat4 camWorld;uniform float mist;uniform vec3 lampPos[6];uniform float lampK[6];uniform float flash;uniform float fade;uniform float exposure;uniform float raw;uniform float color;uniform float photo;uniform float danger;
uniform float farKeep;uniform float aoOn;uniform float aoN;uniform float bloomS;uniform float bloomW;uniform float volOn;uniform sampler2D tBloomA;uniform sampler2D tBloomB;uniform float coneK;uniform float finish;
varying vec2 vUv;
const float BY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer(vec2 p){int x=int(mod(p.x,4.));int y=int(mod(p.y,4.));return (BY[x+y*4]+.5)/16.;}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 emit(vec3 s,float th){float y=dot(s,vec3(.3,.59,.11));float w=smoothstep(.06,.30,(s.r-s.b)/(y+.08));return s*max(y-th,0.)/(y+.01)*w;}
vec3 TD0(vec2 u){return min(texture2D(tDiffuse,u).rgb,vec3(1.));}
float linZ(float d){return cn*cf/(cf-d*(cf-cn));}
void main(){
  vec2 px=floor(vUv*res);
  vec2 dc=vUv-.5;vec2 off=dc*dot(dc,dc)*(.012+danger*.03);
  vec3 c;
  c.r=TD0(vUv+off).r;c.g=TD0(vUv).g;c.b=TD0(vUv-off).b;
  c=pow(max(c*exposure,0.),vec3(1./2.2));
  if(raw>.5){gl_FragColor=vec4(pow(max(TD0(vUv)*exposure,0.),vec3(1./2.2)),1.);return;}
  vec3 bl=vec3(0.);
  float kk=res.y/288.;
  if(bloomS>.5){float br=mix(hash(px),.5,farKeep)*6.28;   // R5 G1: over the town an ordered rotation (a 4x4 pattern the eye averages out) instead of white noise
  for(int j=0;j<3;j++){float rr=(j==0?2.:(j==1?5.:9.))*kk;float wt=(j==0?.5:(j==1?.33:.17));
    for(int i=0;i<8;i++){float a=br+float(i)*.7854;vec2 o=vec2(cos(a),sin(a))*rr/res;
      vec3 s=pow(max(TD0(vUv+o),0.),vec3(1./2.2));bl+=emit(s,.5)*wt;}}}
  bl*=vec3(1.1,.92,.75)*.125;
  c+=bl*.32*8.;
  if(bloomW>0.){c+=(texture2D(tBloomA,vUv).rgb*.6+texture2D(tBloomB,vUv).rgb*.9)*vec3(1.,.82,.58)*bloomW*.85;}
  float l=dot(c,vec3(.3,.59,.11));
  {
    float d0=texture2D(tDepth,vUv).r;
    if(aoOn>.5&&d0<.9999&&linZ(d0)<90.){
      float z=linZ(d0);float rad=clamp(28./z,2.,22.)*kk;float occ=0.;
      float rot=mix(hash(px),bayer(px),farKeep)*6.2832;
      for(int i=0;i<16;i++){if(float(i)>=aoN)break;
        float fi=(float(i)+.5)/aoN;float a=rot+float(i)*2.39996;
        vec2 o=vec2(cos(a),sin(a))*sqrt(fi)*rad/res;
        float dz=z-linZ(texture2D(tDepth,vUv+o).r);
        occ+=step(.03,dz)*step(dz,.6)*(1.-dz/.6);
      }
      float ao=1.-.6*occ/aoN*(1.-farKeep*smoothstep(18.,35.,z));   // R6 G2: AO only in the near 18-35 m of the town (a 4x4 pattern at 40-90 m was a 2 px checker)
      c*=mix(1.,ao,smoothstep(0.,.5,1.-l));
      l=dot(c,vec3(.3,.59,.11));
    }
  }
  if(mist>.01){
    vec3 cp=camWorld[3].xyz;
    float dd=texture2D(tDepth,vUv).r;
    vec4 vp=invProj*vec4(vUv*2.-1.,min(dd,.99999)*2.-1.,1.);vp/=vp.w;
    vec3 wp=(camWorld*vec4(vp.xyz,1.)).xyz;
    if(dd<.9999&&wp.y<.6){float gp=0.;for(int i=0;i<6;i++){vec3 dl=wp-lampPos[i];float hd=dot(dl.xz,dl.xz);gp+=lampK[i]*step(0.,lampPos[i].y)*(exp(-hd/.9)*.8+exp(-hd/4.5)*.45);}gp*=1.-smoothstep(.25,.6,wp.y);float nr=(1.-smoothstep(1.5,10.,length(wp-cp)))*(1.-smoothstep(.25,.6,wp.y));c=c*(1.+.3*nr*vec3(1.,.92,.8))+vec3(.02,.017,.013)*nr*mist;{float gk=1.-smoothstep(10.,26.,length(wp-cp));c=c*(1.+gp*gk*vec3(1.5,1.05,.5))+vec3(.55,.3,.12)*gp*gk*.06*mist;}}
    vec3 rd=wp-cp;float Lr=length(rd);float L=min(Lr,40.);rd=normalize(rd);float fk=1.-farKeep*smoothstep(40.,110.,Lr);   // farKeep: the far town (cityscape.js) is seen over the roofs: no street-level crush / mist on it
    vec3 pe=cp+rd*L;
    float k=0.9,dy=pe.y-cp.y;
    float hs=abs(k*dy)<.01?exp(-k*cp.y):exp(-k*cp.y)*(1.-exp(-k*dy))/(k*dy);
    vec3 pm=cp+rd*L*.5;vec2 np=pm.xz*.28+vec2(time*.05,time*.02);
    float nz=.5+.5*sin(np.x*1.7+sin(np.y*1.3+time*.1)*1.6)*sin(np.y*2.1-np.x*.6+time*.07);
    float od=.3*L*hs*(.55+.9*nz)*(1.+.7*exp(-1.6*max(pm.y,0.)));
    float fm=(1.-exp(-od))*mist;
    float warm=0.;for(int i=0;i<6;i++){vec3 dl=pm-lampPos[i];warm+=lampK[i]*(exp(-dot(dl,dl)/(5.5+0.))+.15*exp(-dot(dl,dl)/60.)*step(0.,lampPos[i].y));}
    vec3 smog=mix(vec3(.16,.17,.22),vec3(.18,.145,.095),smoothstep(6.,26.,L));vec3 mc=mix(smog,vec3(.62,.44,.24),clamp(warm,0.,1.)*.4)*(.85+.3*nz)*(1.-.3*smoothstep(16.,36.,L));
    if(dd<.9999)c*=mix(1.,.5,smoothstep(10.,25.,L)*smoothstep(.45,.8,rd.y));   // far masses seen from below sink into the sky instead of showing as pale sheets
    {float fw=smoothstep(10.,30.,L)*(dd<.9999?1.:0.)*(1.-smoothstep(.45,.8,rd.y))*fk*(1.-farKeep);if(fw>0.){vec2 o1=vec2(3.,0.)/res*kk,o2=vec2(0.,3.)/res*kk;
      vec3 nb=(pow(max(TD0(vUv+o1)*exposure,0.),vec3(1./2.2))+pow(max(TD0(vUv-o1)*exposure,0.),vec3(1./2.2))+pow(max(TD0(vUv+o2)*exposure,0.),vec3(1./2.2))+pow(max(TD0(vUv-o2)*exposure,0.),vec3(1./2.2)))*.25;
      vec3 lw=vec3(.3,.59,.11);float y0=dot(c,lw),y1=y0+clamp(dot(c-nb,lw),-.06,.06)*0.*fw;y1=min(max(mix(y1,(y1-.22)*8.+.22,fw),0.),y0*1.5+.03);c*=clamp(y1/max(y0,.004),0.,3.);}}
    c=mix(c,mc,min(clamp(fm,0.,.8),(dd<.9999?mix(.8,.15,smoothstep(6.,22.,L))*fk:.8)));
    c*=mix(1.,dd<.9999?mix(1.,.92,fk*(1.-farKeep)):1.,smoothstep(12.,34.,L));
    if(volOn>.5){float sl=min(L,30.);float sh=0.;float ds=sl/12.;float j0=hash(px+time)*ds;
      for(int s=0;s<12;s++){float t=j0+float(s)*ds;vec3 p=cp+rd*t;
        float n3=.55+.9*(.5+.5*sin(p.x*.9+time*.07)*sin(p.z*1.1-time*.05)*sin(p.y*.8+1.3));
        float dens=exp(-.9*max(p.y,0.))*n3;
        for(int i=0;i<6;i++){vec3 dl=p-lampPos[i];float d2=dot(dl,dl);float cn2=-dl.y/(sqrt(d2)+1e-4);
          float cone=smoothstep(-.2,.5,cn2)*smoothstep(.05,.55,cn2);
          sh+=lampK[i]*dens*cone/(1.+1.2*d2)*smoothstep(.2,2.5,t);}}
      c+=vec3(1.,.66,.34)*min(sh*ds*coneK*mist,.1);}
    else {float sl=min(L,30.);float sh=0.;const float K=3.;float sk=sqrt(K);
      float nz2=nz;
      for(int i=0;i<6;i++){vec3 o=lampPos[i]-cp;float t0=dot(o,rd);float h2=max(dot(o,o)-t0*t0,0.);float a=sqrt(1.+K*h2);
        float I=(atan(sk*(sl-t0)/a)+atan(sk*t0/a))/(sk*a);
        vec3 q=cp+rd*clamp(t0,0.,sl);vec3 dq=q-lampPos[i];float cone=smoothstep(-.2,.5,-dq.y/(length(dq)+1e-4));
        sh+=lampK[i]*I*cone*exp(-length(o)/6.)*smoothstep(7.,10.,length(o))*smoothstep(-.5,3.,t0)*smoothstep(-.32,-.1,rd.y)*(.35+exp(-.9*max(q.y,0.)))*(.55+.9*nz2);}
      c+=vec3(1.,.66,.34)*min(sh*coneK*mist,.3);}
    l=dot(c,vec3(.3,.59,.11));
  }
  if(farKeep>0.){float y0=dot(c,vec3(.3,.59,.11));float ys=max((y0-.11)*1.45+.11,y0*.72);c*=mix(1.,clamp(ys/max(y0,.003),.72,1.6),farKeep);l=dot(c,vec3(.3,.59,.11));}   // R4 P1: night contrast over the roofs (walls darken, snow and glow lift)
  if(farKeep>0.){   // R6 G2: near black walls get a toe (L* ~9) and a 1-2 px cool rim wherever a near edge meets the sky (depth jump of 15 m or more upward)
    float d1=texture2D(tDepth,vUv).r;
    if(d1<.9999){float z1=linZ(d1);
      if(z1>1.&&z1<60.){
        float zu2=max(linZ(texture2D(tDepth,vUv+vec2(0.,2.)/res).r),linZ(texture2D(tDepth,vUv+vec2(0.,1.)/res).r));
        float rim=step(15.,zu2-z1)*step(.9999,texture2D(tDepth,vUv+vec2(0.,2.)/res).r)*.3;   // R7 S3: the rim only against the sky, at 30 %
        {float yt=dot(c,vec3(.3,.59,.11));c+=vec3(.105,.083,.070)*farKeep*(1.-smoothstep(8.,40.,z1))*(1.-smoothstep(0.,.16,yt));}   // R8: toe lifted ~2x (roof N mean L 42 -> 48). R7 S3: a small warm toe that keeps the hue (was a slate-blue floor that erased the brick)
        c+=vec3(.06,.075,.11)*farKeep*rim*(1.-smoothstep(25.,60.,z1));
      }}
    l=dot(c,vec3(.3,.59,.11));
  }
  vec3 tint=mix(vec3(.74,.84,1.),vec3(1.12,.95,.72),smoothstep(.06,.42,l));
  vec3 sep=vec3(l)*tint;
  float red=clamp((c.r-max(c.g,c.b))*1.8,0.,1.);
  float blu=clamp((c.b-c.r)*2.5,0.,1.);
  float keep=clamp(.3+red*.35+blu*.3+color+(1.-smoothstep(.02,.3,l))*.15,0.,1.3);
  keep+=farKeep*.35;
  c=mix(sep,c,keep);
  c*=mix(vec3(1.),vec3(.93,.98,1.08),farKeep*(1.-red)*smoothstep(.05,.25,l));
  float hl=smoothstep(.02,.3,l);
  c*=mix(vec3(.82,.86,.95),vec3(1.06,.96,.84),hl);
  float lift=clamp(exposure-1.,0.,1.);c=max(c-.035+lift*.045,0.);c=1.-exp(-c*(2.2+lift*.6));c=c*c*(3.-2.*c)*.25+c*.75;c=pow(c,vec3(1.25-lift*.3));
  vec2 q=vUv-.5;c*=1.-dot(q,q)*(1.4+photo*1.2);
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.15,.98,.74),photo*.85);
  {
    float inside=1.-clamp(mist,0.,1.);
    // 9: scene grade -- cool blue outside, warm amber inside, drained as the detection gauge rises (all subtle)
    c*=mix(vec3(.965,.99,1.045),vec3(1.045,.985,.9),inside);
    float lq=dot(c,vec3(.3,.59,.11));
    c=mix(c,vec3(lq)*mix(vec3(.95,.98,1.04),vec3(1.06,.97,.85),inside),danger*.4);
    // 8: film finish (medium+): halation round hot lights, soft period grade, gentle extra vignette, finer animated grain
    if(finish>.5){
      if(bloomW>0.){vec3 hh=texture2D(tBloomB,vUv).rgb*vec3(1.,.38,.16)*.1*(1.-.7*farKeep);hh=mix(hh,vec3(dot(hh,vec3(.33))),farKeep*.6);c+=hh;}
      c=mix(c,c*c*(3.-2.*c),.12);
      c=max(c+vec3(.006,.008,.012)*(1.-lq),0.);
      vec2 qq=(vUv-.5)*vec2(1.,.8);c*=1.-.22*smoothstep(.25,.75,length(qq)*1.35);
      float gs=floor(time*30.);vec2 g1=px+gs*vec2(37.,17.);
      float gn=(hash(g1)+hash(g1*1.7+11.)+hash(g1*.6+5.))/3.-.5;
      c+=gn*(.05-lq*.03)*(1.-photo)*(1.-farKeep);
    }
  }
  c+=vec3(1.,.97,.9)*flash;
  c+=vec3(.026,.03,.04)*(1.-smoothstep(0.,.16,l))*(1.-photo);
  vec2 gp=floor(px)+floor(time*24.)*vec2(17.,31.);
  c+=(hash(gp)-.5)*(.035-l*.015+photo*.05)*(1.-farKeep);
  c+=(bayer(px)-.5)/64.*(1.-farKeep);   // R6 G2: no ordered dither on the half-float town path
  c*=1.-fade;
  gl_FragColor=vec4(c,1.);
}`;

const BVS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const BRIGHT_FS = `precision highp float;uniform sampler2D tex;uniform float exposure;varying vec2 vUv;
void main(){vec2 e=vec2(1.)/vec2(textureSize(tex,0));vec3 a=vec3(0.);
  for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)*e*2.;vec3 s=pow(max(min(texture2D(tex,vUv+o).rgb,vec3(1.))*exposure,0.),vec3(1./2.2));float y=dot(s,vec3(.3,.59,.11));float w=smoothstep(.06,.30,(s.r-s.b)/(y+.08));a+=s*max(y-.56,0.)/(y+.01)*w*4.0;}
  gl_FragColor=vec4(a*.25,1.);}`;
const BLUR_FS = `precision highp float;uniform sampler2D tex;uniform vec2 dir;varying vec2 vUv;
void main(){vec3 a=texture2D(tex,vUv).rgb*.227;
  a+=(texture2D(tex,vUv+dir*1.385).rgb+texture2D(tex,vUv-dir*1.385).rgb)*.316;
  a+=(texture2D(tex,vUv+dir*3.231).rgb+texture2D(tex,vUv-dir*3.231).rgb)*.070;
  gl_FragColor=vec4(a,1.);}`;

// per-level settings (see blueprint_h1 WP1)
const LV = {
  low:    { scale: 1, dpr: 0.75,   samples: 2, ao: 0, aoN: 8,  bloomS: 0, bloomW: 0,   vol: 0, coneK: 15, smaa: 0, shadow: 0, finish: 0, puddle: [240, 135] },
  medium: { scale: 1,    dpr: 1,   samples: 4, ao: 1, aoN: 8,  bloomS: 1, bloomW: 1.4, vol: 0, coneK: 22, smaa: 1, shadow: 1, finish: 1, puddle: [480, 270] },
  high:   { scale: 1,    dpr: 1.25, samples: 4, ao: 1, aoN: 10, bloomS: 1, bloomW: 1.6, vol: 1, coneK: 20, smaa: 1, shadow: 2, finish: 1, puddle: [960, 540] },
};

export function createPost(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  let rt = null, rt2 = null, rtF = null, bA, bB, bC, bD, smaa = null;
  const FLOAT_OK = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const uniforms = {
    tDiffuse: { value: null }, tDepth: { value: null }, cn: { value: 0.05 }, cf: { value: 200 }, res: { value: new THREE.Vector2(RES_W, RES_H) }, time: { value: 0 },
    exposure: { value: 1 }, raw: { value: /[?&](raw|nograde)/.test(location.search) ? 1 : 0 }, flash: { value: 0 }, fade: { value: 0 }, color: { value: 0 }, photo: { value: 0 }, danger: { value: 0 }, invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, mist: { value: 1 }, lampPos: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, -99, 0)) }, lampK: { value: slotK },
    aoOn: { value: 1 }, farKeep: { value: 0 }, aoN: { value: 8 }, bloomS: { value: 1 }, bloomW: { value: 0 }, volOn: { value: 0 }, coneK: { value: 15 }, finish: { value: 1 }, tBloomA: { value: null }, tBloomB: { value: null },
  };
  const mk = (fs, u) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: BVS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false })); const sc = new THREE.Scene(); sc.add(q); sc.userData.m = q.material; return sc; };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms }));
  const postScene = new THREE.Scene(); postScene.add(quad);
  const brightU = { tex: { value: null }, exposure: uniforms.exposure }, blurU = { tex: { value: null }, dir: { value: new THREE.Vector2() } };
  const brightS = mk(BRIGHT_FS, brightU), blurS = mk(BLUR_FS, blurU);
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let cfg = LV.medium, W = RES_W, H = RES_H;

  function blur(src, dst, horiz) {
    blurU.tex.value = src.texture; blurU.dir.value.set(horiz ? 1 / src.width : 0, horiz ? 0 : 1 / src.height);
    renderer.setRenderTarget(dst); renderer.render(blurS, oc);
  }
  const mkRT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { ...lin, depthBuffer: false, ...o });

  // every level owns its render targets and SMAA pass: created once on first use, then only swapped (a switch allocates nothing and compiles nothing)
  const sets = {};
  function mkSet(q) {
    const c = LV[q], W = Math.round(RES_W * c.dpr), H = Math.round(RES_H * c.dpr);
    const sw = Math.round(RES_W * c.scale * c.dpr), sh = Math.round(RES_H * c.scale * c.dpr), r = { cfg: c, W, H };
    r.rt = new THREE.WebGLRenderTarget(sw, sh, { ...lin, samples: c.samples }); r.rt.depthTexture = new THREE.DepthTexture(sw, sh);
    r.rt2 = mkRT(W, H, { depthBuffer: false });
    if (FLOAT_OK) { r.rtF = new THREE.WebGLRenderTarget(sw, sh, { ...lin, samples: c.samples, type: THREE.HalfFloatType }); r.rtF.depthTexture = new THREE.DepthTexture(sw, sh); }   // R5 G1: over the town the scene target is half float (an 8 bit linear target bands in the dark sky, and the dither that hid it was the grain)
    r.bA = mkRT(sw / 4, sh / 4); r.bB = mkRT(sw / 4, sh / 4); r.bC = mkRT(sw / 8, sh / 8); r.bD = mkRT(sw / 8, sh / 8);
    if (c.smaa) { r.smaa = new SMAAPass(W, H); r.smaa.renderToScreen = true; }
    return r;
  }
  function setLevel(q) {
    const S = sets[q] || (sets[q] = mkSet(LV[q] ? q : 'medium'));
    cfg = S.cfg; W = S.W; H = S.H;
    if (renderer.domElement.width !== W || renderer.domElement.height !== H) renderer.setSize(W, H, false);
    ({ rt, rt2, bA, bB, bC, bD } = S); rtF = S.rtF || null; smaa = S.smaa || null;
    uniforms.tDiffuse.value = rt.texture; uniforms.tDepth.value = rt.depthTexture; uniforms.res.value.set(W, H);
    uniforms.tBloomA.value = bA.texture; uniforms.tBloomB.value = bD.texture;
    uniforms.aoOn.value = cfg.ao; uniforms.aoN.value = cfg.aoN; uniforms.bloomS.value = cfg.bloomS; uniforms.bloomW.value = cfg.bloomW; uniforms.volOn.value = cfg.vol; uniforms.coneK.value = cfg.coneK; uniforms.finish.value = cfg.finish;
    renderer.shadowMap.enabled = cfg.shadow > 0;
    renderer.shadowMap.type = cfg.shadow === 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.shadowMap.needsUpdate = true;
    return cfg;
  }
  setLevel('medium');
  for (const q in LV) sets[q] || (sets[q] = mkSet(q));   // all levels up front (SMAA's lookup images load asynchronously; GL storage is only allocated on first use)
  return {
    renderer, uniforms, setLevel, get cfg() { return cfg; }, pre: null,
    // a 16x9 target with the same format / MSAA / depth texture as the level's scene target (for prewarming first draws without paying for full-size pixels)
    get floating() { return !!rtF && uniforms.farKeep.value > .01; }, floatOK: FLOAT_OK,
    tinyTarget(q, f = false) { const t = new THREE.WebGLRenderTarget(16, 9, { ...lin, samples: LV[q].samples, ...(f ? { type: THREE.HalfFloatType } : {}) }); t.depthTexture = new THREE.DepthTexture(16, 9); return t; },   // pre(renderer, scene, camera): runs before the main scene pass (puddle reflection)
    render(scene, camera) {
      uniforms.invProj.value.copy(camera.projectionMatrixInverse); uniforms.camWorld.value.copy(camera.matrixWorld); uniforms.cn.value = camera.near; uniforms.cf.value = camera.far;
      if (this.pre) this.pre(renderer, scene, camera);
      const tg = rtF && uniforms.farKeep.value > .01 ? rtF : rt;
      uniforms.tDiffuse.value = tg.texture; uniforms.tDepth.value = tg.depthTexture;
      renderer.setRenderTarget(tg); renderer.render(scene, camera);
      if (cfg.bloomW > 0) {
        brightU.tex.value = tg.texture; renderer.setRenderTarget(bA); renderer.render(brightS, oc);
        blur(bA, bB, true); blur(bB, bA, false);
        blur(bA, bC, true); blur(bC, bD, false); blur(bD, bC, true); blur(bC, bD, false);
      }
      if (cfg.smaa && smaa) { renderer.setRenderTarget(rt2); renderer.render(postScene, oc); renderer.setRenderTarget(null); smaa.render(renderer, null, rt2); }
      else { renderer.setRenderTarget(null); renderer.render(postScene, oc); }
    },
  };
}
