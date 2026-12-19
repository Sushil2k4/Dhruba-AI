// A single indexed surface folds from four compass vanes to a bundle of
// signal paths, a calibrated ring, and a seismogram. u travels along a vane,
// v goes across its crease. All forms share the same material coordinates.
const vertex = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 viewport,pivot,look;
uniform float scale,time,chapter,reading;
uniform int kind;
uniform bool dial;
out vec3 world;
out vec2 uv;
out float light;
flat out float wing;
const float tau=6.2831853;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float rand(float v){return fract(sin(v*35.347)*1354.751);}
vec3 vane(float u,float v,float k){
 float s=1.-u, crease=abs(v), a=k*tau*.25;
 float w=.32*s*s*(1.+.23*sin(4.*u+.5*time+k)*sin(3.14*u));
 vec3 p=vec3(u+crease*w,v*w,
      .19*s*(1.-crease)*cos(u*3.+.4*sin(time*.71))-.09*s*crease);
 p.yz=turn(u*1.9+.45*sin(time*.43+k*.8+3.*u)*sin(u*3.14))*p.yz;
 p.y+=s*u*.34*cos(3.*u+time*.32);
 p.z+=s*u*.3*sin(4.*u+time*.64+k);
 p.xy=turn(a+.26+.12*sin(time*.29))*p.xy;
 return p;
}
vec3 signal(float u,float v,float k){
 float x=3.9*(u-.5),a=1.25*k+v*1.4+time*.36;
 return vec3(x,.26*sin(2.*x+a)+.4*(k-1.5)+x*.23,.54*cos(a+2.*x));
}
vec3 compass(float u,float v,float k){
 float a=(u*.25+k*.25)*tau+.16*sin(.42*time);
 float phase=3.*a-time*.43;
 float r=.71+.19*v*cos(phase)+.066*sin(phase*2.+v*2.);
 return vec3(r*cos(a),r*sin(a),.26*v*sin(phase)+.1*sin(phase*2.));
}
vec3 trace(float u,float v,float k){
 float x=(u-.5)*3.6;
 float y=sin(x*11.+time+k*.24+v*.7)*exp(-x*x*3.);
 return vec3(x, .105*v+.063*(k-1.5)+y*(.1+.5*reading),.3*sin(3.*x+v+time*.34));
}
void main(){
 float k=float(gl_InstanceID);
 float n=float(gl_VertexID);
 float u=float(gl_VertexID/49)/112.,v=float(gl_VertexID%49)/24.-1.;
 wing=k;
 light=1.;
 vec3 p;
 float split=smoothstep(.0,1.,chapter);
 float ring=smoothstep(1.,2.,chapter);
 float wave=smoothstep(2.,3.,chapter);
 float close=smoothstep(3.,4.,chapter);
 if(kind==0){
   if(dial) p=compass(u,v,k);
   else {
    p=vane(u,v,k);
    if(chapter>0.) p=mix(p,signal(u,v,k),split);
    if(chapter>1.) p=mix(p,compass(u,v,k),ring);
    if(chapter>2.) p=mix(p,trace(u,v,k),wave);
    if(chapter>3.) p=mix(p,vane(u,v,k),close);
   }
 }else{
   // Orbital ellipses and their moving packet heads share a coordinate frame.
   u=kind==1?floor(n*.5)/639.:0.;
   float loop=mod(k,5.);
   float a=tau*(u+.017*time*(1.+.28*loop)+.1*loop);
   float r=(dial?.96:.86)+.084*loop;
   if(kind==1)r+=(mod(n,2.)-.5)*(1.0+.095*loop)/scale;
   p=vec3(cos(a)*r,sin(a)*r,0.);
   p.yz=turn(.24+loop*.285)*p.yz;
   p.xy=turn(loop*.8+chapter*.37)*p.xy;
   light=(.24+.73*pow(1.-u,25.))*(1.-.14*loop);
   if(kind==2)light=.9;
   if(kind==3){
     float h=rand(n+1.);
     p=vec3(rand(n+4.)*5.-2.5,rand(n+9.)*3.-1.5,h*2.-1.);
     p.xy=turn(.008*time)*p.xy;
     light=.45*h*h;
   }
 }
 uv=vec2(u,v);
 float swing=sin(chapter*3.14159);
 p.xz=turn((dial?.1:.21)+look.x*.32+.15*sin(.35*time)+swing*.9)*p.xz;
 p.yz=turn((dial?-.16:.07)-look.y*.28+.13*cos(.5*time)+swing*.6)*p.yz;
 p.xy=turn(-.30*chapter+.90*wave-.90*close)*p.xy;
 world=p;
 float perspective=1.-.26*p.z;
 vec2 pos=pivot*2.-1.;
 gl_Position=vec4(pos*perspective+2.*p.xy*scale/viewport,-.28*p.z,perspective);
 gl_PointSize=kind==3?1.+light*4.:6.;
}
`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform float time,chapter,reading;
uniform int kind;
uniform bool dial;
in vec3 world;
in vec2 uv;
in float light;
flat in float wing;
out vec4 color;
float sq(float x){return x*x;}
float ridge(float x,float center,float width){return exp(-sq((x-center)/width));}
float grain(vec2 xy){
 return fract(52.982*fract(dot(xy,vec2(.06711,.005837))))-.5;
}
void main(){
 vec3 copper=vec3(1.,.285,.085);
 if(kind!=0){
   vec3 c=wing==1.||wing==4.?copper:vec3(.77,.87,.87);
   float mask=kind==1?1.:smoothstep(0.,.48,.5-distance(gl_PointCoord,vec2(.5)));
   color=vec4(c*1.26,mask*light*(dial?.32:1.-.84*sin(chapter*.7854)));
   return;
 }
 float u=uv.x,v=uv.y;
 float ring=dial?1.:max(0.,1.-abs(chapter-2.));
 vec3 N=normalize(cross(dFdx(world),dFdy(world)));
 vec3 R=reflect(normalize(world-vec3(0.,0.,3.84)),N);
 // Two broad strip lights, one narrow horizon and a warm reflector.
 float h=R.y-.21*R.x;
 float strip=ridge(h,.4,.31)+.67*ridge(h,-.82,.19);
 float edge=pow(1.-abs(N.z),2.);
 float l=.178+.66*strip+.38*ridge(h,.6,.06)+.35*edge;
 l*=.78+.22*cos(uv.y*2.+wing*.34+3.*u+time*.37);
 float fiber=(v+.06*sin(u*6.+v*4.+wing))*55.;
 float rate=fwidth(fiber);
 float ribs=cos(fiber*3.14159)*(.2+.11*sin(fiber*.37))*(1.-smoothstep(.48,1.98,rate));
 float sheen=grain(gl_FragCoord.xy)*.085;
 vec3 base=mix(vec3(.013,.052,.062),vec3(.50,.70,.71),smoothstep(.09,.56,l));
 vec3 c=mix(base,vec3(1.,.98,.905),smoothstep(.48,.96,l))*(1.+ribs+sheen);
 float band=1.-smoothstep(.045,.056,abs(v+.68));
 float rim=1.-smoothstep(.006,.018,1.-abs(v));
 float crease=ridge(v,.0,.026);
 float progress=fract(atan(world.x,world.y)/6.2831853+1.);
 float loss=ring*step(reading,progress)*step(0.,reading);
 float heat=max(loss,max(band,crease*.84)*(dial?.26:1.));
 c=mix(c,copper*(.34+1.55*l+ribs),heat);
 c+=rim*vec3(.78,.89,.86)*.84;
 float pulse=fract(.45*time-u+wing*.23);
 c+=vec3(1.,.7,.43)*ridge(pulse,.6,.09)*(band+crease+rim);
 c*=1.-.42*abs(sin(chapter*1.5708));
 color=vec4(c,1.);
}
`;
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
    kind: loc("kind"),
  };
}

export function createField(gl: WebGL2RenderingContext, dial = false) {
  const u = compile(gl, vertex, fragment);
  const at = (name: string) => gl.getUniformLocation(u.program, name);
  gl.useProgram(u.program);
  const reading = at("reading");
  gl.uniform1i(at("dial"), +dial);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  const indices: number[] = [];
  for (let i = 0; i < 112; i++)
    for (let j = 0; j < 48; j++) {
      const a = i * 49 + j;
      indices.push(a, a + 1, a + 49, a + 1, a + 50, a + 49);
    }
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(indices),
    gl.STATIC_DRAW,
  );
  return {
    draw(
      t: number,
      chapter: number,
      x: number,
      y: number,
      mobile: boolean,
      value: number,
    ) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(u.viewport, w, h);
      const weight = (n: number) => Math.max(0, 1 - Math.abs(chapter - n));
      const cx = mobile
        ? 0.5
        : 0.727 - 0.5 * weight(2) - 0.227 * weight(4) - 0.5 * weight(3);
      const cy = mobile
        ? 0.32 + 0.32 * weight(4)
        : 0.51 + 0.18 * weight(4) - 0.23 * weight(3);
      gl.uniform2f(u.pivot, dial ? 0.5 : cx, dial ? 0.5 : cy);
      let radius = mobile
        ? Math.min(w * 0.472, h * 0.235)
        : Math.min(w * 0.25, h * 0.395);
      if (dial) radius = Math.min(h * 0.5, w * 0.39);
      else
        radius *=
          1 +
          0.36 * Math.abs(Math.sin(chapter * Math.PI)) -
          0.21 * weight(2) -
          0.42 * weight(4) -
          0.55 * weight(3);
      gl.uniform1f(u.scale, radius);
      gl.uniform1f(u.time, t);
      gl.uniform1f(u.chapter, chapter);
      gl.uniform2f(u.look, x, y);
      gl.uniform1f(reading, value);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.uniform1i(u.kind, 0);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        indices.length,
        gl.UNSIGNED_SHORT,
        0,
        4,
      );
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(
        gl.SRC_ALPHA,
        gl.ONE,
        gl.ONE,
        gl.ONE_MINUS_SRC_ALPHA,
      );
      gl.depthMask(false);
      gl.uniform1i(u.kind, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 1280, 4);
      gl.uniform1i(u.kind, 2);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, 4);
      gl.uniform1i(u.kind, 3);
      gl.drawArrays(gl.POINTS, 0, dial ? 240 : 960);
      gl.depthMask(true);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(u.program);
    },
  };
}
