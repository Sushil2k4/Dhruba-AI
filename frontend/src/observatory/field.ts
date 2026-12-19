// The star sits at the camera's pivot. Perspective applies to the filaments,
// orbital tracks and motes around it. All geometry is generated on the GPU.
const uniforms = `
uniform vec2 viewport, pivot, look;
uniform float scale, time, chapter, density;
const float tau=6.28318530718;
float gate(float a,float b){ return smoothstep(a,b,chapter); }
float stage(float x){return 1.-smoothstep(0.,1.,abs(chapter-x));}
float hash(float n){
  vec3 p=fract(vec3(n,n+11.3,n+4.2)*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
`;

const screen = `#version 300 es
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
}`;
const light = `#version 300 es
precision highp float;
precision highp int;
${uniforms}
out vec4 color;
float beam(vec2 p,float len,float width){
  return exp(-p.x/len-p.y/(width/(1.+95.*p.x)+.00032));
}
void main(){
  vec2 p=(gl_FragCoord.xy-pivot)/scale;
  float d=length(p);
  vec2 a=abs(p);
  float power=1.-.94*stage(1.)-.5*stage(2.)-.3*stage(3.);
  vec3 gas=mix(vec3(.018,.38,.36),vec3(.53,.13,.045),stage(2.));
  vec3 c=vec3(.009,.037,.049)+gas*(.17*exp(-3.1*d)+.29*exp(-10.*d));
  vec2 q=spin(-.44)*p;
  c+=gas*.055*exp(-abs(q.y-.045*sin(q.x*6.))*6.);
  c+=vec3(.02,.11,.135)*exp(-length(p-vec2(.25,.45))*4.);
  // Analytic bloom: broad atmospheric halo and narrow diffraction spikes.
  vec3 hot=vec3(.65,.99,.91);
  vec2 b=abs(spin(.785398)*p);
  float flare=beam(a.yx,.11,.0065)+beam(a,.057,.006);
  flare+=.29*(beam(b,.03,.003)+beam(b.yx,.03,.003));
  flare+=.20*beam(a,.25,.0013);
  float radiance=exp(-17.*d)*.55+exp(-44.*d)*.72+1.2*exp(-135.*d);
  c+=power*(radiance*hot+flare*vec3(.9,1.,.94));
  c+=power*vec3(.95,1.,.92)*smoothstep(.0,1.,1.2-pow(a.x*740.,.65)*pow(a.y*600.,.55)-a.y*6.-a.x*13.);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  color=vec4(c+(grain-.5)*.016,1.);
}`;
const vertex = `#version 300 es
precision highp float;
precision highp int;
${uniforms}
uniform int kind;
uniform float segments;
out vec3 tint;
out float softness;
vec3 cool=vec3(.12,1.,.79);
vec3 ice=vec3(.78,1.,.95);
vec3 copper=vec3(1.,.66,.31);
vec3 film(float t, vec3 seed, float arm, float noise){
  // Bent sheets wrap around a tilted equatorial plane. Depth offsets split
  // the sheet into a fan near its outer edge.
  float band=seed.x-.5;
  float drift=time*.09+seed.y*2.;
  float r=.014+pow(t,1.16)*1.13;
  float twist=1.52*exp(-3.7*t)+.07*sin(t*8.+drift)+.12*sin(seed.z*6.+drift)*t;
  float phase=arm*tau*.5+.13+twist + band*(.35+.36*t)+noise*.27;
  vec3 p=vec3(r*cos(phase), r*sin(phase),0.);
  p.z=(seed.y-.5)*(.042+.22*t)+sin(t*10.+time*.2+band*5.)*.047+noise*.26;
  p.yz=spin(.98)*p.yz;
  p.xy=spin(.40)*p.xy;
  return p;
}
void main(){
  float id=float(gl_InstanceID);
  float v=float(gl_VertexID);
  float t=v/segments;
  float alpha=1.,size=1.;
  vec3 p;
  float split=stage(1.);
  float fault=stage(2.);
  float detect=stage(3.);
  float settle=gate(3.,4.);
  softness=.2;
  if(kind==0){
    // Distant stars occupy a much larger volume than the telemetry.
    vec3 seed=vec3(hash(v+11.),hash(v+336.),hash(v+820.));
    p=vec3((seed.x-.5)*4.,(seed.y-.5)*2.,(seed.z-.5)*1.45);
    p.xy=spin(.04*chapter+.002*time)*p.xy;
    alpha=(.18+1.04*pow(hash(v+7.),3.))*(.8+.2*sin(v+time));
    size=1.12+pow(seed.z,9.)*3.6;
    tint=mix(ice,copper,step(.87,hash(v+98.)));
    if(seed.z>.992){size*=3.;softness=.92;}
  } else if(kind==1||kind==2){
    bool dust=kind==2;
    float strand=dust?v+719.:id;
    vec3 seed=vec3(hash(strand+51.),hash(strand+751.),hash(strand+280.));
    float arm=mod(strand,2.);
    float cloud=dust?(hash(v+143.)-.5)*(.2+pow(seed.y,3.)*2.):0.;
    if(dust) t=fract(hash(v+15.)-time*(.024+.071*hash(v+93.)));
    // A concentrated inner stream and two warmer tracers run through the diffuse fan.
    float lane=hash(strand+31.);
    vec3 filament=seed;
    if(lane<.43){
      filament=mix(vec3(.75,.46,.50),seed,.09);
      if(lane<.11)filament=mix(vec3(.3,.84,.75),seed,.045);
      cloud*=.14;
    }
    p=film(t,filament,arm,cloud);
    float s=arm>.5?-1.:1.;
    // Scroll releases the streams into distinct channels then disturbs one channel.
    float rail=floor(seed.x*5.)-2.;
    vec3 bus=vec3(s*t,(rail*.09+.007*(seed.z-.5))+.21*s*t,.16*rail);
    p=mix(p,bus,split);
    float hot=step(.5,seed.y);
    float shock=sin(32.*t-time*1.4+seed.x*5.)*sin(t*7.+seed.z);
    p.y+=hot*(fault*.16+detect*.035)*shock;
    p.z+=fault*.27*(seed.z-.5);
    p.xy=spin(.25*fault-.55*detect+.1*settle)*p.xy;
    vec3 base=mix(vec3(.07,.46,.64),cool,seed.x);
    tint=mix(base,ice,smoothstep(.68,1.,seed.y));
    if(lane<.43)tint=mix(cool,ice,seed.z*.52);
    if(lane<.11||seed.z>.969)tint=copper;
    tint=mix(tint,vec3(1.,.235,.066),hot*(fault+detect));
    float packet=pow(max(0.,cos(t*19.+time*(1.+seed.y)+seed.z*15.)),12.);
    alpha=(.028+.11*seed.y*seed.y+.13*packet)*(1.-smoothstep(.52,1.,t))*smoothstep(.0,.125,t);
    if(dust){
      size=1.27+5.4*pow(hash(v+232.),7.);
      alpha=(.45+packet*1.25)*(.52+seed.x)*(1.-smoothstep(.67,1.,t))*smoothstep(.01,.11,t);
      softness=.64;
      if(seed.x>.993){size*=4.;softness=.97;}
    }
    alpha*=1.-.79*split;
  }else{
    // Paths and their moving beacons use exactly the same inclination and radius.
    bool beacon=kind==4;
    float n=beacon?v:id;
    if(beacon)t=fract(.075*time/(n+1.)+hash(n+27.));
    float r=.145+.046*n;
    float angle=t*tau;
    p=vec3(r*cos(angle),r*sin(angle),0.);
    p.yz=spin(.54+.98*hash(n+13.)+detect*.24)*p.yz;
    p.xy=spin(.32+.32*n+time*.009)*p.xy;
    tint=n==3.||n==6.?copper:ice;
    alpha=(beacon?1.15:.10+.15*hash(n+54.))*(1.-split);
    if(!beacon&&mod(n,3.)==1.)alpha*=smoothstep(.28,.45,fract(t*170.));
    size=5.+hash(n+145.)*7.;
    softness=.65;
  }
  p.xz=spin(look.x*.16+split*.16+detect*.55)*p.xz;
  p.yz=spin(look.y*.18+fault*.4-.18*settle)*p.yz;
  float zoom=1.+gate(.0,.55)*.45-.60*gate(.65,1.2)+fault*.26+.21*settle;
  float perspective=2.35/(2.35-p.z);
  vec2 pixel=pivot+p.xy*scale*perspective*zoom;
  vec2 uv=pixel/viewport;
  float shade=pivot.x>viewport.x*.6? smoothstep(.22,.64,uv.x):1.-smoothstep(.40,.70,uv.y);
  tint*=alpha*(.10+.90*shade)*(.81+.35*p.z);
  gl_PointSize=max(1.,size*density*perspective);
  gl_Position=vec4(uv*2.-1.,-.25*p.z,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform int kind;
in vec3 tint;
in float softness;
out vec4 color;
void main(){
  float value=1.;
  if(kind==0||kind==2||kind==4){
    vec2 p=2.*gl_PointCoord-1.;
    float dd=dot(p,p);
    value=exp(-dd*mix(2.,24.,softness))+.24*exp(-dd*3.);
    if(softness>.9)value=.21*exp(-dd*3.);
    if(kind==4)value+=1.4*exp(-dd*60.);
  }
  color=vec4(tint*value,1.);
}`;

export function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const program = gl.createProgram()!;
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error =
      gl.getProgramInfoLog(program) ||
      gl
        .getAttachedShaders(program)
        ?.map((s) => gl.getShaderInfoLog(s))
        .join(" ");
    gl.deleteProgram(program);
    throw new Error(error || "WebGL program unavailable");
  }
  const loc = (key: string) => gl.getUniformLocation(program, key);
  return {
    program,
    viewport: loc("viewport"),
    pivot: loc("pivot"),
    scale: loc("scale"),
    time: loc("time"),
    look: loc("look"),
    chapter: loc("chapter"),
    density: loc("density"),
    kind: loc("kind"),
    segments: loc("segments"),
  };
}

export function createField(gl: WebGL2RenderingContext) {
  const backdrop = compile(gl, screen, light);
  const stars = compile(gl, vertex, fragment);
  return {
    draw(
      elapsed: number,
      chapter: number,
      x: number,
      y: number,
      dpr: number,
      mobile: boolean,
    ) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      const unit = mobile
        ? Math.min(w * 1.02, h * 0.58)
        : Math.min(h, w * 0.72);
      const warp = Math.sin(Math.min(1, chapter) * Math.PI);
      const originX = mobile ? 0.5 : 0.734 + warp * 0.06;
      const originY = mobile ? 0.265 : 0.51;
      gl.viewport(0, 0, w, h);
      for (const pass of [backdrop, stars]) {
        gl.useProgram(pass.program);
        gl.uniform2f(pass.viewport, w, h);
        gl.uniform2f(pass.pivot, w * originX, h * originY);
        gl.uniform2f(pass.look, x, y);
        gl.uniform1f(pass.density, dpr);
        gl.uniform1f(pass.scale, unit);
        gl.uniform1f(pass.time, elapsed);
        gl.uniform1f(pass.chapter, chapter);
        if (pass === backdrop) {
          gl.disable(gl.BLEND);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
          function batch(kind: number, length: number, count = 1) {
            gl.uniform1i(stars.kind, kind);
            gl.uniform1f(stars.segments, length - 1);
            gl.drawArraysInstanced(
              count === 1 ? gl.POINTS : gl.LINE_STRIP,
              0,
              length,
              count,
            );
          }
          batch(0, mobile ? 1600 : 5300);
          batch(1, mobile ? 105 : 170, mobile ? 152 : 264);
          batch(2, mobile ? 8400 : 24500);
          batch(3, 641, 8);
          batch(4, 8);
        }
      }
    },
    dispose() {
      gl.deleteProgram(backdrop.program);
      gl.deleteProgram(stars.program);
    },
  };
}
