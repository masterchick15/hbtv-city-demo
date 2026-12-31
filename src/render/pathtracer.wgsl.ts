export const traceWGSL = /* wgsl */`
struct U { pos:vec4f, right:vec4f, up:vec4f, fwd:vec4f, sun:vec4f, sunCol:vec4f, haze:vec4f, size:vec4f }
struct Tri { a:vec4f, b:vec4f, c:vec4f, na:vec4f, nb:vec4f, nc:vec4f, x:vec4f }
struct Node { lo:vec3f, first:u32, hi:vec3f, count:u32 }
struct Mat { color:vec4f, emit:vec4f, layer:vec4f }
struct Hit { t:f32, id:i32, u:f32, v:f32 }
@group(0) @binding(0) var<uniform> U0:U;
@group(0) @binding(1) var<storage,read> tris:array<Tri>;
@group(0) @binding(2) var<storage,read> nodes:array<Node>;
@group(0) @binding(3) var<storage,read> mats:array<Mat>;
@group(0) @binding(4) var<storage,read_write> accum:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> gbuf:array<vec4f>;
@group(0) @binding(6) var albedo:texture_2d_array<f32>;
@group(0) @binding(7) var glow:texture_2d_array<f32>;
@group(0) @binding(8) var sky:texture_2d<f32>;
@group(0) @binding(9) var smp:sampler;
var<private> seed:u32;
fn rnd()->f32 { seed = seed*747796405u+2891336453u; let w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return f32((w>>22u)^w)/4294967296.0; }
fn unit()->vec3f { let z=rnd()*2.0-1.0; let a=rnd()*6.2831853; let r=sqrt(max(0.0,1.0-z*z)); return vec3f(r*cos(a),r*sin(a),z); }
fn slab(n:u32, o:vec3f, inv:vec3f, far:f32)->f32 {
  let a=(nodes[n].lo-o)*inv; let b=(nodes[n].hi-o)*inv; let s=min(a,b); let l=max(a,b);
  let t0=max(max(s.x,s.y),max(s.z,0.0)); let t1=min(min(l.x,l.y),min(l.z,far));
  return select(1e30,t0,t0<=t1);
}
fn trace(o:vec3f, d:vec3f, far:f32, anyHit:bool)->Hit {
  var h=Hit(far,-1,0.0,0.0); let inv=1.0/d; var stack:array<u32,48>; var sp=0; var n=0u;
  if (slab(0u,o,inv,far)>=1e30) { return h; }
  loop {
    let node=nodes[n];
    if (node.count>0u) {
      for (var i=node.first; i<node.first+node.count; i++) {
        let e1=tris[i].b.xyz-tris[i].a.xyz; let e2=tris[i].c.xyz-tris[i].a.xyz;
        let p=cross(d,e2); let det=dot(e1,p); if (abs(det)<1e-9) { continue; }
        let s=o-tris[i].a.xyz; let u=dot(s,p)/det; if (u<0.0||u>1.0) { continue; }
        let q=cross(s,e1); let v=dot(d,q)/det; if (v<0.0||u+v>1.0) { continue; }
        let t=dot(e2,q)/det; if (t>0.002&&t<h.t) { h=Hit(t,i32(i),u,v); if (anyHit) { return h; } }
      }
    } else {
      var a=node.first; var b=a+1u; var ta=slab(a,o,inv,h.t); var tb=slab(b,o,inv,h.t);
      if (tb<ta) { let k=a; a=b; b=k; let q=ta; ta=tb; tb=q; }
      if (ta<1e30) { n=a; if (tb<1e30 && sp<48) { stack[sp]=b; sp++; } continue; }
    }
    if (sp==0) { break; } sp--; n=stack[sp];
  }
  return h;
}
fn skyAt(d:vec3f, cap:f32)->vec3f {
  let uv=vec2f(atan2(d.z,d.x)/6.2831853+0.5, asin(clamp(d.y,-1.0,1.0))/3.14159265+0.5);
  return min(textureSampleLevel(sky,smp,uv,0.0).rgb, vec3f(cap))*U0.sunCol.w*select(1.0,1.6,cap<10.0);
}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u) {
  let size=vec2u(U0.size.xy); let px=id.xy+vec2u(0u,u32(U0.right.w)); if (px.x>=size.x||px.y>=size.y) { return; }
  let k=px.y*size.x+px.x; let frame=u32(U0.size.z);
  seed=k*9277u+frame*26699u; _=rnd();
  let p=((vec2f(px)+vec2f(rnd(),rnd()))/vec2f(size)*2.0-1.0)*vec2f(1.0,-1.0);
  var d=normalize(U0.fwd.xyz+U0.right.xyz*p.x+U0.up.xyz*p.y);
  var o=U0.pos.xyz;
  // thin lens depth of field
  if (U0.pos.w>0.0) {
    let focus=o+d*U0.fwd.w; let a=rnd()*6.2831853; let r=sqrt(rnd())*U0.pos.w;
    o+=normalize(U0.right.xyz)*cos(a)*r+normalize(U0.up.xyz)*sin(a)*r; d=normalize(focus-o);
  }
  var light=vec3f(0.0); var through=vec3f(1.0); var first=vec4f(0.0,0.0,0.0,1e5); var sharp=true;
  for (var bounce=0; bounce<4; bounce++) {
    var h=trace(o,d,1500.0,false);
    let tw=(-1.27-o.y)/d.y;
    let water=d.y<0.0 && tw>0.0 && tw<h.t && (o.z+d.z*tw)>225.0;
    var n:vec3f; var base:vec3f; var emit=vec3f(0.0); var rough:f32; var metal:f32;
    if (water) {
      h.t=tw; let w=(o+d*tw).xz; let tm=U0.haze.w;
      n=normalize(vec3f(0.035*sin(w.x*0.7+w.y*0.3+tm)+0.02*sin(w.x*2.3-tm*1.7),1.0,0.035*cos(w.y*0.9-w.x*0.2+tm)+0.02*cos(w.y*2.9+tm*1.3)));
      base=vec3f(0.004,0.045,0.065); rough=0.02; metal=0.0;
    } else {
      if (h.id<0) { light+=through*skyAt(d, select(4.0,60.0,sharp)); break; }
      let t=tris[h.id]; let w=1.0-h.u-h.v;
      n=normalize(t.na.xyz*w+t.nb.xyz*h.u+t.nc.xyz*h.v);
      let uv=vec2f(t.a.w,t.b.w)*w+vec2f(t.c.w,t.na.w)*h.u+vec2f(t.nb.w,t.nc.w)*h.v;
      let m=mats[u32(t.x.w)];
      base=m.color.rgb*t.x.rgb; emit=m.emit.rgb; rough=m.color.w; metal=m.emit.w;
      if (m.layer.x>=0.0) { base*=textureSampleLevel(albedo,smp,uv,i32(m.layer.x),0.0).rgb; }
      if (m.layer.y>=0.0) { emit*=textureSampleLevel(glow,smp,uv,i32(m.layer.y),0.0).rgb; }
    }
    if (dot(n,d)>0.0) { n=-n; }
    let pos=o+d*h.t+n*0.004;
    if (bounce==0) { first=vec4f(n,h.t); }
    light+=through*emit*0.7;
    let fres=mix(0.04,1.0,pow(1.0-clamp(dot(-d,n),0.0,1.0),5.0))*(1.0-rough*0.8);
    let pSpec=clamp(mix(fres,1.0,metal),0.06,0.95);
    if (rnd()<pSpec) {
      d=normalize(reflect(d,n)+unit()*rough*rough); if (dot(d,n)<=0.0) { break; }
      through*=mix(vec3f(fres),base,metal)/pSpec; sharp=rough<0.3;
    } else {
      // next event estimation toward a sun disc gives soft shadows
      let l=normalize(U0.sun.xyz+unit()*U0.sun.w); let nl=dot(n,l);
      through*=base*(1.0-metal)*(1.0-fres)/(1.0-pSpec);
      if (nl>0.0 && trace(pos,l,1500.0,true).id<0) { light+=through*U0.sunCol.rgb*nl/3.14159265; }
      d=normalize(n+unit()); sharp=false;
    }
    o=pos;
    if (bounce>1) { let q=clamp(max(through.r,max(through.g,through.b)),0.05,1.0); if (rnd()>q) { break; } through/=q; }
  }
  if (first.w<1e5) { let a=first.w*U0.size.w; light=mix(light,U0.haze.rgb,1.0-exp(-a*a)); }
  light*=min(1.0, 10.0/max(max(light.r,max(light.g,light.b)),0.001));
  if (frame==0u) { accum[k]=vec4f(light,1.0); } else { accum[k]+=vec4f(light,1.0); }
  gbuf[k]=first;
}`

export const showWGSL = /* wgsl */`
@group(0) @binding(0) var<uniform> S:vec4f; // width, height, samples, exposure
@group(0) @binding(3) var<uniform> R:vec4f; // canvas size
@group(0) @binding(1) var<storage,read> accum:array<vec4f>;
@group(0) @binding(2) var<storage,read> gbuf:array<vec4f>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f { return vec4f(f32((i<<1u)&2u)*2.0-1.0, f32(i&2u)*2.0-1.0, 0.0, 1.0); }
@fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f {
  let size=vec2i(S.xy); let c=clamp(vec2i(p.xy/R.xy*S.xy), vec2i(0), size-1);
  let k=c.y*size.x+c.x; let g=gbuf[k];
  // edge-aware denoise that fades out as samples accumulate
  let step=max(0,i32(round(3.0/sqrt(1.0+S.z*0.08))));
  var sum=vec3f(0.0); var wsum=0.0;
  for (var y=-2; y<=2; y++) { for (var x=-2; x<=2; x++) {
    let q=clamp(c+vec2i(x,y)*step, vec2i(0), size-1); let j=q.y*size.x+q.x; let h=gbuf[j];
    let w=pow(max(dot(g.xyz,h.xyz),0.0),32.0)*exp(-abs(g.w-h.w)/(0.02*g.w+0.05))*exp(-f32(x*x+y*y)*0.25);
    let col=accum[j].rgb/max(accum[j].a,1.0); let ww=select(w,1.0,j==k); sum+=col*ww; wsum+=ww;
  } }
  let x=sum/wsum*S.w*1.2/0.6;
  let v=vec3f(dot(x,vec3f(0.59719,0.35458,0.04823)),dot(x,vec3f(0.076,0.90834,0.01566)),dot(x,vec3f(0.0284,0.13383,0.83777)));
  let f=(v*(v+0.0245786)-0.000090537)/(v*(0.983729*v+0.432951)+0.238081);
  let o=clamp(vec3f(dot(f,vec3f(1.60475,-0.53108,-0.07367)),dot(f,vec3f(-0.10208,1.10813,-0.00605)),dot(f,vec3f(-0.00327,-0.07276,1.07602))),vec3f(0.0),vec3f(1.0));
  return vec4f(pow(o,vec3f(1.0/2.2)),1.0);
}`
