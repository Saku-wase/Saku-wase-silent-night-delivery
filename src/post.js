// Renders the scene at 512x288 and grades it: sepia x "islands of light in deep black" (style ⑥).
import * as THREE from 'three';

export const RES_W = 960, RES_H = 540;

const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const FS = `
precision highp float;
uniform sampler2D tDiffuse;uniform sampler2D tDepth;uniform float cn;uniform float cf;uniform vec2 res;uniform float time;
uniform mat4 invProj;uniform mat4 camWorld;uniform float mist;uniform vec3 lampPos[6];uniform float flash;uniform float fade;uniform float exposure;uniform float raw;uniform float color;uniform float photo;uniform float danger;
varying vec2 vUv;
const float BY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer(vec2 p){int x=int(mod(p.x,4.));int y=int(mod(p.y,4.));return (BY[x+y*4]+.5)/16.;}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float linZ(float d){return cn*cf/(cf-d*(cf-cn));}
void main(){
  vec2 px=floor(vUv*res);
  vec2 dc=vUv-.5;vec2 off=dc*dot(dc,dc)*(.012+danger*.03);
  vec3 c;
  c.r=texture2D(tDiffuse,vUv+off).r;c.g=texture2D(tDiffuse,vUv).g;c.b=texture2D(tDiffuse,vUv-off).b;
  c=pow(max(c*exposure,0.),vec3(1./2.2));
  if(raw>.5){gl_FragColor=vec4(pow(max(texture2D(tDiffuse,vUv).rgb*exposure,0.),vec3(1./2.2)),1.);return;}
  vec3 bl=vec3(0.);
  float kk=res.y/288.;
  {float br=hash(px)*6.28;
  for(int j=0;j<3;j++){float rr=(j==0?2.:(j==1?5.:9.))*kk;float wt=(j==0?.5:(j==1?.33:.17));
    for(int i=0;i<8;i++){float a=br+float(i)*.7854;vec2 o=vec2(cos(a),sin(a))*rr/res;
      vec3 s=pow(max(texture2D(tDiffuse,vUv+o).rgb,0.),vec3(1./2.2));bl+=max(s-.40,0.)*wt;}}}
  bl*=vec3(1.1,.92,.75)*.125;
  c+=bl*.24*8.;
  float l=dot(c,vec3(.3,.59,.11));
  {
    float d0=texture2D(tDepth,vUv).r;
    if(d0<.9999){
      float z=linZ(d0);float rad=clamp(28./z,2.,22.)*kk;float occ=0.;
      float rot=hash(px)*6.2832;
      for(int i=0;i<8;i++){
        float fi=(float(i)+.5)/8.;float a=rot+float(i)*2.39996;
        vec2 o=vec2(cos(a),sin(a))*sqrt(fi)*rad/res;
        float dz=z-linZ(texture2D(tDepth,vUv+o).r);
        occ+=step(.03,dz)*step(dz,.6)*(1.-dz/.6);
      }
      float ao=1.-.6*occ/8.;
      c*=mix(1.,ao,smoothstep(0.,.5,1.-l));
      l=dot(c,vec3(.3,.59,.11));
    }
  }
  if(mist>.01){
    vec3 cp=camWorld[3].xyz;
    float dd=texture2D(tDepth,vUv).r;
    vec4 vp=invProj*vec4(vUv*2.-1.,min(dd,.99999)*2.-1.,1.);vp/=vp.w;
    vec3 wp=(camWorld*vec4(vp.xyz,1.)).xyz;
    vec3 rd=wp-cp;float L=min(length(rd),40.);rd=normalize(rd);vec3 pe=cp+rd*L;
    float k=0.9,dy=pe.y-cp.y;
    float hs=abs(k*dy)<.01?exp(-k*cp.y):exp(-k*cp.y)*(1.-exp(-k*dy))/(k*dy);
    vec3 pm=cp+rd*L*.5;vec2 np=pm.xz*.28+vec2(time*.05,time*.02);
    float nz=.5+.5*sin(np.x*1.7+sin(np.y*1.3+time*.1)*1.6)*sin(np.y*2.1-np.x*.6+time*.07);
    float od=.3*L*hs*(.55+.9*nz);
    float fm=(1.-exp(-od))*mist;
    float warm=0.;for(int i=0;i<6;i++){vec3 dl=pm-lampPos[i];warm+=exp(-dot(dl,dl)/(5.5+0.)) ;}
    vec3 mc=mix(vec3(.15,.18,.26),vec3(.62,.44,.24),clamp(warm,0.,1.)*.45)*(.85+.3*nz);
    if(dd<.9999)c*=mix(1.,.5,smoothstep(10.,25.,L)*smoothstep(.45,.8,rd.y));   // far masses seen from below sink into the sky instead of showing as pale sheets
    {float fw=smoothstep(10.,30.,L)*(dd<.9999?1.:0.)*(1.-smoothstep(.45,.8,rd.y));if(fw>0.){vec2 o1=vec2(3.,0.)/res*kk,o2=vec2(0.,3.)/res*kk;
      vec3 nb=(pow(max(texture2D(tDiffuse,vUv+o1).rgb*exposure,0.),vec3(1./2.2))+pow(max(texture2D(tDiffuse,vUv-o1).rgb*exposure,0.),vec3(1./2.2))+pow(max(texture2D(tDiffuse,vUv+o2).rgb*exposure,0.),vec3(1./2.2))+pow(max(texture2D(tDiffuse,vUv-o2).rgb*exposure,0.),vec3(1./2.2)))*.25;
      vec3 lw=vec3(.3,.59,.11);float y0=dot(c,lw),y1=y0+clamp(dot(c-nb,lw),-.06,.06)*0.*fw;y1=max(mix(y1,(y1-.22)*8.+.22,fw),0.);c*=clamp(y1/max(y0,.004),0.,3.);}}
    c=mix(c,mc,min(clamp(fm,0.,.8),(dd<.9999?mix(.8,.15,smoothstep(6.,22.,L)):.8)));
    c*=mix(1.,dd<.9999?.92:1.,smoothstep(12.,34.,L));
    {float sl=min(L,30.);float sh=0.;const float K=3.;float sk=sqrt(K);
      float nz2=nz;
      for(int i=0;i<6;i++){vec3 o=lampPos[i]-cp;float t0=dot(o,rd);float h2=max(dot(o,o)-t0*t0,0.);float a=sqrt(1.+K*h2);
        float I=(atan(sk*(sl-t0)/a)+atan(sk*t0/a))/(sk*a);
        vec3 q=cp+rd*clamp(t0,0.,sl);vec3 dq=q-lampPos[i];float cone=smoothstep(-.2,.5,-dq.y/(length(dq)+1e-4));
        sh+=I*cone*exp(-length(o)/6.)*smoothstep(7.,10.,length(o))*smoothstep(-.5,3.,t0)*smoothstep(-.32,-.1,rd.y)*(.35+exp(-.9*max(q.y,0.)))*(.55+.9*nz2);}
      c+=vec3(1.,.66,.34)*min(sh*15.*mist,.6);}
    l=dot(c,vec3(.3,.59,.11));
  }
  vec3 tint=mix(vec3(.74,.84,1.),vec3(1.12,.95,.72),smoothstep(.06,.42,l));
  vec3 sep=vec3(l)*tint;
  float red=clamp((c.r-max(c.g,c.b))*1.8,0.,1.);
  float blu=clamp((c.b-c.r)*2.5,0.,1.);
  float keep=clamp(.3+red*.35+blu*.3+color+(1.-smoothstep(.02,.3,l))*.15,0.,1.3);
  c=mix(sep,c,keep);
  float hl=smoothstep(.02,.3,l);
  c*=mix(vec3(.82,.86,.95),vec3(1.06,.96,.84),hl);
  float lift=clamp(exposure-1.,0.,1.);c=max(c-.035+lift*.045,0.);c=1.-exp(-c*(2.2+lift*.6));c=c*c*(3.-2.*c)*.25+c*.75;c=pow(c,vec3(1.25-lift*.3));
  vec2 q=vUv-.5;c*=1.-dot(q,q)*(1.4+photo*1.2);
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.15,.98,.74),photo*.85);
  c+=vec3(1.,.97,.9)*flash;
  c+=vec3(.026,.03,.04)*(1.-smoothstep(0.,.16,l))*(1.-photo);
  vec2 gp=floor(px)+floor(time*24.)*vec2(17.,31.);
  c+=(hash(gp)-.5)*(.035-l*.015+photo*.05);
  c+=(bayer(px)-.5)/64.;
  c*=1.-fade;
  gl_FragColor=vec4(c,1.);
}`;

export function createPost(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(RES_W, RES_H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const rt = new THREE.WebGLRenderTarget(RES_W, RES_H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
  rt.depthTexture = new THREE.DepthTexture(RES_W, RES_H);
  const uniforms = {
    tDiffuse: { value: rt.texture }, tDepth: { value: rt.depthTexture }, cn: { value: 0.05 }, cf: { value: 200 }, res: { value: new THREE.Vector2(RES_W, RES_H) }, time: { value: 0 },
    exposure: { value: 1 }, raw: { value: /[?&](raw|nograde)/.test(location.search) ? 1 : 0 }, flash: { value: 0 }, fade: { value: 0 }, color: { value: 0 }, photo: { value: 0 }, danger: { value: 0 }, invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, mist: { value: 1 }, lampPos: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, -99, 0)) },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms }));
  const postScene = new THREE.Scene(); postScene.add(quad);
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    renderer, uniforms,
    render(scene, camera) {
      uniforms.invProj.value.copy(camera.projectionMatrixInverse); uniforms.camWorld.value.copy(camera.matrixWorld); uniforms.cn.value = camera.near; uniforms.cf.value = camera.far;
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(postScene, oc);
    },
  };
}
