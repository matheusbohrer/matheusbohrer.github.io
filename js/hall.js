/* The dark museum hall on the first screen.
   The hall and the Watchman were rendered once from the game's own models into colour, surface and depth
   images. This script relights those images every frame, so the light, shadows and reflections are real
   while the page stays small enough for a phone. */
(() => {
  const canvas = document.getElementById('hall');
  const hero = canvas.closest('.hero');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const DATA = {"0":{"rect":[0.5537109375,0.3645833333333333,0.0625,0.3888888888888889],"face":[0.5945638020833334,0.40151515151515155]},"1":{"rect":[0.67578125,0.2743055555555556,0.103515625,0.5711805555555556],"face":[0.70562744140625,0.3269314236111111]},"2":{"rect":[0.76171875,0.08680555555555555,0.2373046875,0.9131944444444444],"face":[0.8534670525196335,0.19580333769633507]},"3":{"rect":[0.7529296875,0.1232638888888889,0.2470703125,0.8767361111111112],"face":[0.8609266368620986,0.3028020674057085]},"cam":{"m":[[0.9997462034225464,-0.0008875693310983479,-0.022512003779411316,-1.2000000476837158],[-0.022529494017362595,-0.03938590735197067,-0.9989700317382812,-5.5],[-4.734318492793932e-10,0.9992237091064453,-0.039395906031131744,6.199999809265137],[0.0,0.0,0.0,1.0]],"fov":1.2480461597442627}};
  const DIR = 'img/hall/';
  const POSES = 4;

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;

  const small = matchMedia('(max-width: 800px)').matches;
  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const HEAD = `precision highp float;
uniform vec2 res;uniform vec4 view;uniform vec2 tanv;uniform mat3 rot;uniform vec3 eye,torch,aim;
uniform float power,shown,time;uniform vec4 rect;
uniform sampler2D rA,rL,rN,rD,mA,mN,mD,shade;
const int STEPS=${small ? 20 : 40};
float unpack(vec3 d){float v=(d.r*255.*256.+d.g*255.)/65535.;return 4./max(v,.0004);}
bool inside(vec2 q){return q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.;}
vec2 local(vec2 uv){return (uv-rect.xy)/rect.zw;}
float depthAt(vec2 uv){float z=unpack(texture2D(rD,uv).rgb);vec2 q=local(uv);
  if(shown>.5&&inside(q))z=min(z,unpack(texture2D(mD,q).rgb));return z;}
vec3 world(vec2 uv,float z){vec2 n=vec2(uv.x*2.-1.,1.-uv.y*2.);return eye+rot*(vec3(n*tanv,-1.)*z);}
vec3 project(vec3 p){vec3 c=(p-eye)*rot;return vec3(.5+.5*c.x/(-c.z*tanv.x),.5-.5*c.y/(-c.z*tanv.y),-c.z);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
`;
  /* first pass, at half size: how much of the torch is blocked on the way to each point */
  const SHADOW = HEAD + `void main(){
  vec2 s=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res,uv=view.xy+s*view.zw;
  float z=depthAt(uv),occ=0.;
  vec3 P=world(uv,z),toL=torch-P;
  if(dot(-normalize(toL),normalize(aim-torch))>.93){
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int i=0;i<STEPS;i++){
      float t=(float(i)+j)/float(STEPS);t=t*t*.92+.012;
      vec3 c=project(P+toL*t);if(!inside(c.xy)||c.z<4.)break;
      float dz=c.z-depthAt(c.xy),lim=.16+.012*c.z;
      if(dz<4.5)occ=max(occ,smoothstep(lim,lim*2.4,dz));
      if(occ>.98)break;
    }
  }
  gl_FragColor=vec4(occ,clamp(4./z,0.,1.),0.,1.);
}`;
  const FRAG = HEAD + `
/* second pass: smooth that result, but never across an edge */
float lightAt(vec2 s,float z){
  vec2 px=2./res;float sum=0.,all=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 o=vec2(float(x),float(y));
    vec2 t=texture2D(shade,vec2(s.x,1.-s.y)+o*px).rg;
    float w=exp(-dot(o,o)*.22)/(1.+pow(abs(4./z-t.g)*255.,2.)*.35);
    sum+=t.r*w;all+=w;
  }
  return 1.-sum/max(all,1e-4);
}
void main(){
  vec2 s=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;
  vec2 uv=view.xy+s*view.zw;
  vec3 alb=pow(texture2D(rA,uv).rgb,vec3(2.2));
  vec3 amb=pow(texture2D(rL,uv).rgb,vec3(2.2));
  vec3 nrm=texture2D(rN,uv).rgb*2.-1.;
  vec3 rd=texture2D(rD,uv).rgb;float z=unpack(rd),rough=rd.b,glow=0.;
  vec2 q=local(uv);
  if(shown>.01&&inside(q)){
    vec4 m=texture2D(mA,q);float a=m.a*shown;
    if(a>.004){vec3 mc=pow(m.rgb,vec3(2.2)),mn=texture2D(mN,q).rgb*2.-1.;vec3 md=texture2D(mD,q).rgb;
      alb=mix(alb,mc,a);nrm=normalize(mix(nrm,mn,a)+1e-4);
      amb=mix(amb,mc*(.012+.03*max(mn.z,0.)+.035*max(-mn.x*.4+mn.y*.6,0.))*vec3(.6,.75,1.),a);
      if(m.a>.5){z=unpack(md);rough=.62;}glow=md.b*a;}
  }
  nrm=normalize(nrm);
  vec3 P=world(uv,z),toL=torch-P;float d=length(toL);vec3 L=toL/d,V=normalize(eye-P);
  vec3 axis=normalize(aim-torch);float c=dot(-L,axis);
  float cone=smoothstep(.945,.992,c);float hot=smoothstep(.985,.9995,c);
  float ring=.93+.07*sin(acos(clamp(c,-1.,1.))*150.);
  float beam=(cone*.62*ring+hot*.75)*power;
  vec3 col=amb*(.9+.1*power);
  if(beam>.002){
    float sh=lightAt(s,z);
    float fall=1./(1.+.0011*d*d);float nl=max(dot(nrm,L),0.);
    vec3 H=normalize(L+V);float g=mix(180.,10.,sqrt(clamp(rough,0.,1.)));
    float spec=pow(max(dot(nrm,H),0.),g)*(1.-rough)*1.1;
    col+=vec3(1.,.87,.68)*beam*fall*sh*(alb*nl*2.1+spec);
    col+=alb*vec3(1.,.8,.6)*beam*fall*.035;
  }
  /* light bouncing off whatever the torch is on */
  float dA=length(aim-P);col+=alb*vec3(1.,.78,.58)*power*.05/(1.+dA*dA*.018);
  col+=vec3(1.,.86,.55)*glow*2.2;
  col=1.-exp(-col*1.75);
  col=pow(col,vec3(1./2.2));
  col+=(hash(gl_FragCoord.xy+time)-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`;
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (frag) => {
    const prog = gl.createProgram(), at = {};
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    return { prog, u: new Proxy(at, { get: (t, k) => (k in t ? t[k] : (t[k] = gl.getUniformLocation(prog, k))) }) };
  };
  const shadowPass = program(SHADOW), lightPass = program(FRAG), passes = [shadowPass, lightPass];
  const both = (set) => passes.forEach((p) => { gl.useProgram(p.prog); set(p.u); });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /* the half-size shadow picture */
  const half = { w: 1, h: 1, tex: gl.createTexture(), fbo: gl.createFramebuffer() };
  const resizeHalf = () => {
    half.w = canvas.width >> 1;
    half.h = canvas.height >> 1;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, half.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, half.w, half.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
    for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, half.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, half.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const image = (name) => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = DIR + name + '.webp';
  });
  const texture = (img, nearest) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7); /* a spare unit, so the ones in use stay bound */
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    const f = nearest ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const set = async (name) => {
    const [a, n, d] = await Promise.all([image(name + '-a'), image(name + '-n'), image(name + '-d')]);
    return [texture(a), texture(n), texture(d, true)];
  };
  const bind = (unit, name, tex) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    both((u) => gl.uniform1i(u[name], unit));
  };

  /* camera */
  const M = DATA.cam.m;
  const eye = [M[0][3], M[1][3], M[2][3]];
  const right = [M[0][0], M[1][0], M[2][0]], up = [M[0][1], M[1][1], M[2][1]], back = [M[0][2], M[1][2], M[2][2]];
  const tx = Math.tan(DATA.cam.fov / 2), ty = tx * 9 / 16;
  const along = (o, ...parts) => parts.reduce((p, [v, k]) => p.map((c, i) => c + v[i] * k), o);
  const torch = along(eye, [right, -2.6], [up, .5]);

  const view = [0, 0, 1, 1];
  const light = { x: .6, y: .45 }, want = { x: .6, y: .45 };
  let pan = .6, power = 0, pose = 0, shown = 1, target = 1, seen = 0, away = 0, last = 0, touched = -1e9;
  let running = false, visible = true, sets = [];

  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.25) * Math.min(1, 1500 / w);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    resizeHalf();
  };
  const frame = () => {
    const a = canvas.width / canvas.height, b = 16 / 9, zoom = a < 1.2 ? .8 : 1; /* closer on phones */
    const w = (a > b ? 1 : a / b) * zoom, h = (a > b ? b / a : 1) * zoom;
    view[0] = Math.max(0, Math.min(1 - w, pan - w / 2));
    view[1] = zoom < 1 ? .1 : (1 - h) * .45;
    view[2] = w;
    view[3] = h;
  };
  const draw = (now) => {
    frame();
    const n = [light.x * 2 - 1, 1 - light.y * 2];
    const aim = along(eye, [right, n[0] * tx * 26], [up, n[1] * ty * 26], [back, -26]);
    both((u) => {
      gl.uniform4fv(u.view, view);
      gl.uniform3fv(u.aim, aim);
      gl.uniform1f(u.shown, shown);
    });
    gl.useProgram(shadowPass.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, half.fbo);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, null); /* a picture can't be read while it is drawn */
    gl.viewport(0, 0, half.w, half.h);
    gl.uniform2f(shadowPass.u.res, half.w, half.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(lightPass.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, half.tex);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1i(lightPass.u.shade, 7);
    gl.uniform2f(lightPass.u.res, canvas.width, canvas.height);
    gl.uniform1f(lightPass.u.power, power);
    gl.uniform1f(lightPass.u.time, still.matches ? 0 : (now / 1000) % 10);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const usePose = (i) => {
    pose = i;
    both((u) => gl.uniform4fv(u.rect, DATA[i].rect));
    bind(4, 'mA', sets[i][0]);
    bind(5, 'mN', sets[i][1]);
    bind(6, 'mD', sets[i][2]);
  };
  const lit = () => {
    const f = DATA[pose].face, dx = (light.x - f[0]) * 16 / 9, dy = light.y - f[1];
    return Math.hypot(dx, dy) < (pose > 1 ? .34 : .24);
  };
  const tick = (now) => {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    const t = now / 1000;
    if (now - touched > 4000) { /* nobody is steering: the light looks around on its own */
      want.x = .66 + .2 * Math.sin(t * .43) + .05 * Math.sin(t * 1.1);
      want.y = .43 + .13 * Math.sin(t * .61 + 1);
    }
    const k = 1 - Math.exp(-dt * (now - touched > 4000 ? 2 : 9));
    light.x += (want.x - light.x) * k;
    light.y += (want.y - light.y) * k;
    const narrow = canvas.width / canvas.height < 1.2;
    pan += ((narrow ? Math.max(.5, light.x) : .5) - pan) * (1 - Math.exp(-dt * 1.6));
    power += (1 - power) * (1 - Math.exp(-dt * 1.8));
    /* the Watchman only moves when the light is off him */
    if (lit()) { seen += dt; away = 0; } else if (seen > .5) away += dt;
    if (away > .7) target = 0;
    if (target === 0 && shown < .02 && sets.length > 1) {
      if (!lit()) { usePose((pose + 1) % sets.length); target = 1; seen = 0; away = 0; }
    }
    shown += (target - shown) * (1 - Math.exp(-dt * 7));
    draw(now);
    requestAnimationFrame(tick);
  };
  const run = () => {
    const go = visible && !document.hidden && !still.matches && sets.length;
    if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    if (!go) running = false;
  };
  const steer = (e) => {
    const p = e.touches ? e.touches[0] : e, r = canvas.getBoundingClientRect();
    want.x = view[0] + (p.clientX - r.left) / r.width * view[2];
    want.y = view[1] + (p.clientY - r.top) / r.height * view[3];
    touched = performance.now();
  };
  hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') steer(e); });
  hero.addEventListener('touchstart', steer, { passive: true });
  hero.addEventListener('touchmove', steer, { passive: true });

  (async () => {
    const [a, l, n, d, first] = await Promise.all([image('room-a'), image('room-l'), image('room-n'), image('room-d'), set('m0')]);
    bind(0, 'rA', texture(a));
    bind(1, 'rL', texture(l));
    bind(2, 'rN', texture(n));
    bind(3, 'rD', texture(d, true));
    sets = [first];
    usePose(0);
    both((u) => {
      gl.uniform2f(u.tanv, tx, ty);
      gl.uniformMatrix3fv(u.rot, false, [...right, ...up, ...back]);
      gl.uniform3fv(u.eye, eye);
      gl.uniform3fv(u.torch, torch);
    });
    size();
    if (still.matches) { power = 1; light.x = .6; light.y = .4; pan = .6; }
    draw(0);
    canvas.classList.add('on');
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
    document.addEventListener('visibilitychange', run);
    still.addEventListener('change', run);
    addEventListener('resize', () => { size(); if (!running) draw(0); });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; sets = []; canvas.classList.remove('on'); });
    run();
    for (let i = 1; i < POSES; i++) {
      sets.push(await set('m' + i));
    }
  })().catch(() => canvas.classList.remove('on'));
  /* hook for tests */
  canvas.show = (i, x, y, p = .5) => { running = false; usePose(i); light.x = x; light.y = y; power = 1; shown = 1; pan = p; draw(0); };
})();
