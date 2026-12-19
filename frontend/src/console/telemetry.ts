import { compile } from "../observatory/field";

// All positions are generated in the vertex shader. The three local frames
// share one perspective camera. Screen anchors stay aligned with the DOM.
const vertex = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 viewport, look;
uniform float time, density, segments, damage, verify, presence, focus, available;
uniform int kind, node;
uniform bool lab;
uniform int mode;
uniform float success;
out vec3 tint;
out float glow;
const float tau=6.283185;
float rand(float i){
 vec3 p=fract(vec3(i,i+51.,i+14.)*vec3(.1136,.1031,.0973));
 p+=dot(p,p.zxy+33.33);
 return fract((p.x+p.y)*p.z);
}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 peach=vec3(1.,.58,.20);
vec3 jade=vec3(.16,.95,.78);
vec3 ice=vec3(.83,1.,.98);
vec3 sea=vec3(.09,.49,.66);
vec3 coral=vec3(1.,.18,.09);

void main(){
 float id=float(gl_VertexID), i=float(gl_InstanceID);
 float seed=rand(id+66.), h=rand(id+89.), j=rand(id+188.);
 float t=id/segments;
 float signX=sign(float(node));
 bool core=node==0;
 float R=min(viewport.y*(lab?.239:.301),viewport.x*(lab?.113:.152));
 float r=core?R:R*.48;
 float side=signX*.34;
 vec2 center=viewport*vec2(.5+side,lab?(core?.55:.442):.498);
 float alert=core?damage:0.;
 float light=1.-smoothstep(.0,.8,abs(focus-signX));
 float angle=look.x*.45+time*.055;
 vec3 p=vec3(0.);
 vec3 col=mix(jade,ice,seed);
 float opacity=1.,size=1.;
 glow=.0;
 if(kind==0){
   // Fibonacci surface with meridian ridges and two counter-rotating layers.
   float v=(id+.5)/(segments+1.);
   float phi=acos(1.-2.*v),lon=id*2.399963;
   float ripple=sin(7.*lon+cos(phi*8.+time*.36)*1.8+phi*13.);
   float vein=.5+.5*cos(lon*4.+phi*11.+ripple*.83+time*.22);
   float radius=1.+.025*ripple+alert*.15*sin(phi*17.+time*1.7+lon);
   p=radius*vec3(sin(phi)*cos(lon),cos(phi),sin(phi)*sin(lon));
   if(j>.95)p*=1.07+seed*.45+alert*.6;
   // The generator is an emitter. The scrape store has layered cylindrical bands.
   if(node<0){
     float spin=lon+t*6.+time*.25;
     float spread=.37+.65*sin(phi);
     p=vec3(cos(spin)*spread,1.05-v*2.1,sin(spin)*spread);
     p.y+=.13*sin(spin*3.+time*.4);
     vein=pow(.5+.5*sin(t*35.+spin*2.-time*1.4),2.);
   }
   if(node>0){
     float level=floor(v*4.);
     float height=fract(v*4.);
     p=vec3(cos(lon),level*.51-.92+height*.29,sin(lon));
     vein=1.-smoothstep(.0,.4,abs(height-.5));
   }
   p.xz=turn(angle)*p.xz;
   p.yz=turn(.26+look.y*.45)*p.yz;
   if(core)p.xy=turn(.38)*p.xy;
   float edge=pow(1.-min(1.,abs(p.z)),2.);
   float visible=smoothstep(-.42,.18,p.z);
   opacity=(.09+vein*vein*.61+edge*.76)*(.21+.79*visible);
   if(!core)opacity*=1.4;
   if(j>.95)opacity*=.8;
   size=(core?1.2:1.1)+seed*.82+edge*.78;
   col=mix(sea,jade,vein);
   col=mix(col,ice,edge*.8);
   if(node>0)col=mix(vec3(.18,.47,1.),ice,vein);
   if(seed>.994){glow=1.;size=9.;opacity*=1.7;}
 }else if(kind==1||kind==2){
   // Orbit lines and beacons share the same local plane.
   bool bead=kind==2;
   if(bead){i=id;t=fract(time*(.02+.024*seed)+rand(i+3.));}
   float ratio=1.18+i*(core?.205:.17);
   float a=t*tau;
   p=vec3(cos(a),sin(a),0.)*ratio;
   p.yz=turn(1.29+.18*sin(i*4.1)+look.y*.27)*p.yz;
   p.xy=turn((lab?-.09:.26)+.18*cos(.5+i*1.3)+look.x*.15)*p.xy;
   if(node>0)p.y-=.85;
   if(i==3.&&core)p.xy=turn(.84)*p.xy;
   col=i==1.?peach:mix(jade,ice,.55);
   opacity=bead?1.:(.13+.13*rand(i+10.)+.11*light);
   // The innermost dashboard orbit is the measured success fraction.
   if(!lab&&i==0.){
     if(success<0.)opacity=0.;
     else if(!bead){col=t<success?jade:coral;opacity=.69;}
   }
   if(!bead&&i==2.)opacity*=step(.4,fract(t*220.));
   if(p.z<0.&&length(p.xy)<1.)opacity*=.15;
   size=bead?11.+seed*6.:1.;
   glow=1.;
 }else if(kind==3||kind==4){
   // Inter-node fibres terminate at real service anchors. Flight is
   // illustrative, never a packet counter or a source of numeric readings.
   bool mote=kind==4;
   if(mote){i=id;t=fract(time*(.105+.14*seed)*(mode==2?.33:1.)+rand(id+73.));}
   float lane=mod(i,2.);
   float x=lab?(t+lane-1.)*.34:(t-.5)*1.15;
   float f=rand(i+21.)-.5;
   float arch=sin(t*3.14159265);
   float band=lab?arch:1.;
   float height=lab?(-abs(x)/.34*.108*viewport.y/R+arch*(.18+.16*sin(time*.38+lane*2.))):
     x*.38*viewport.x/R+.22*sin(t*8.+time*.25);
   float phase=t*6.+time*.5+f*4.;
   p=vec3(x*viewport.x/R,height+band*(f*.56+.16*sin(phase)),band*.37*cos(phase));
   p.y+=look.y*.19*band;
   float disturbance=lab?(lane<.5?.6+.4*t:exp(-abs(x)*6.)):.35;
   p.y+=damage*disturbance*(.28+.4*abs(f))*sin(36.*t+f*4.+time*2.)*band;
   p.y+=damage*band*f*.55;
   col=mix(sea,jade,rand(i+1.));
   if(i<4.)col=peach;
   alert=damage*min(1.,disturbance*1.8);
   opacity=mote?(.3+1.45*pow(j,4.)):(.033+.075*pow(rand(i+86.),4.));
   opacity*=smoothstep(.0,.08,t)*smoothstep(0.,.08,1.-t);
   if(mode==3&&lane<.5&&t>.51&&t<.78)opacity*=.04;
   opacity*=1.-alert*.91*smoothstep(.25,.46,cos(t*43.-time*2.5));
   size=1.1+pow(h,6.)*4.;
   if(!lab)opacity*=.6;
   if(!lab&&length(p.xy)<1.)opacity*=.08;
   if(lab&&available<.5)opacity*=.15;
   if(lab)opacity*=1.4;
 }else if(kind==5){
   // A horizontal measurement plane under each lab node.
   float a=t*tau;
   float radius=(.68+i*.15);
   p=vec3(cos(a)*radius,-1.3,sin(a)*radius);
   p.y+=p.z*(.18+look.y*.06);
   opacity=.32*exp(-.5*i)+.035;
   if(i>2.)opacity*=step(.62,fract(t*128.));
 }else if(kind==6){
   p=vec3(0.);
   glow=2.;size=core?42.:20.;opacity=1.;
 }else{
   p=vec3((seed-.5)*viewport.x/R,(h-.5)*viewport.y/R,(j-.5)*2.);
   p.xy+=vec2(look.x,look.y)*p.z*.15;
   size=1.+2.1*j;
   opacity=.11+.43*pow(rand(id+31.),3.)*(.67+.33*sin(time+id));
 }
 float perspective=1./(1.-.103*p.z);
 if(kind>=3&&kind!=5)perspective=1.;
 vec2 position=center+p.xy*perspective*r;
 if(kind==3||kind==4)position=center+p.xy*R;
 if(kind==7)position=viewport*.5+p.xy*R;
 vec2 uv=position/viewport;
 float rim=smoothstep(0.,.10,min(uv.y,1.-uv.y))*smoothstep(0.,.085,min(uv.x,1.-uv.x));
 col=mix(col,coral+col*.19,alert);
 col=mix(col,peach+.1*col,verify*.92);
 col=mix(vec3(.44,.52,.59),col,presence);
 tint=col*opacity*rim*(core?.83+.30*light:.70+.74*light);
 gl_Position=vec4(2.*uv-1.,0.,1.);
 gl_PointSize=max(1.,density*size*perspective);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform int kind;
in vec3 tint;
in float glow;
out vec4 outputColor;
void main(){
 float light=1.;
 if(kind!=1&&kind!=3&&kind!=5){
   vec2 a=abs(gl_PointCoord*2.-1.);
   float d=dot(a,a);
   light=exp(-d*3.8);
   if(glow>.5)light=.42*light+1.45*exp(-d*43.);
   if(glow>1.5)light+=1.55*exp(-min(a.x,a.y)*36.-max(a.x,a.y)*3.);
 }
 vec3 rgb=tint*light;
 outputColor=vec4(rgb,max(max(rgb.r,rgb.g),rgb.b));
}`;

export type Condition = "steady" | "fault" | "verify" | "unknown";
export type Telemetry = {
  condition: Condition;
  focus: number;
  flow: boolean;
  mode?: string;
  success?: number | null;
};
export function createTelemetry(gl: WebGL2RenderingContext, lab: boolean) {
  const u = compile(gl, vertex, fragment);
  const uniform = (name: string) => gl.getUniformLocation(u.program, name);
  const success = uniform("success"),
    mode = uniform("mode"),
    node = uniform("node"),
    damage = uniform("damage"),
    verify = uniform("verify"),
    presence = uniform("presence"),
    focus = uniform("focus"),
    available = uniform("available");
  gl.useProgram(u.program);
  gl.uniform1i(uniform("lab"), +lab);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.clearColor(0, 0, 0, 0);
  let fault = 0,
    recover = 0;
  return {
    draw(
      t: number,
      dt: number,
      dx: number,
      dy: number,
      dpr: number,
      data: Telemetry,
    ) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const factor = dt === 0 ? 1 : 1 - Math.exp(-dt * 4.5);
      fault += (+(data.condition === "fault") - fault) * factor;
      recover += (+(data.condition === "verify") - recover) * factor;
      gl.uniform2f(u.viewport, w, h);
      gl.uniform2f(u.look, dx, dy);
      gl.uniform1f(u.density, dpr);
      gl.uniform1f(u.time, t);
      gl.uniform1f(damage, fault);
      gl.uniform1f(verify, recover);
      gl.uniform1f(presence, +(data.condition !== "unknown"));
      gl.uniform1f(available, +data.flow);
      gl.uniform1f(focus, data.focus);
      const batch = (kind: number, count: number, instances = 1) => {
        gl.uniform1i(u.kind, kind);
        gl.uniform1f(u.segments, count - 1);
        gl.drawArraysInstanced(
          instances === 1 ? gl.POINTS : gl.LINE_STRIP,
          0,
          count,
          instances,
        );
      };
      gl.uniform1f(success, data.success == null ? -1 : data.success / 100);
      gl.uniform1i(
        mode,
        data.mode === "outage" ? 3 : data.mode === "latency" ? 2 : 0,
      );
      gl.uniform1i(node, 0);
      batch(7, 720);
      batch(3, 92, lab ? 62 : 35);
      if (data.flow) batch(4, lab ? 1560 : 670);
      for (let k = lab ? -1 : 0; k <= (lab ? 1 : 0); k++) {
        gl.uniform1i(node, k);
        batch(0, k ? 2350 : w < 500 ? 5400 : 11000);
        batch(1, 320, k ? 3 : 5);
        batch(2, k ? 3 : 5);
        if (lab) batch(5, 235, 8);
        batch(6, 1);
      }
    },
    dispose() {
      gl.deleteProgram(u.program);
    },
  };
}
