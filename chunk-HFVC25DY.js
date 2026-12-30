import{a as M,b as A}from"./chunk-4I4AXNEM.js";import"./chunk-IMPBB4AK.js";var _=`#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`,N=`#version 300 es
precision highp float;
out vec4 color;
uint mixBits(uint h) { h ^= h >> 16; h *= 0x7feb352dU; h ^= h >> 15; h *= 0x846ca68bU; return h ^ (h >> 16); }
float hash(ivec2 p, int seed) {
  return float(mixBits(uint(p.x) + mixBits(uint(p.y) + mixBits(uint(seed)))) >> 8) / 16777216.;
}
vec2 slope(ivec2 cell, int n, int seed) {
  float turn = 6.2831853 * hash(ivec2(cell.x % n, cell.y % n), seed);
  return vec2(cos(turn), sin(turn));
}
float waves(vec2 p, int n, int seed) {
  vec2 x = p * float(n), f = fract(x);
  ivec2 i = ivec2(floor(x));
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  float a = dot(slope(i, n, seed), f), b = dot(slope(i + ivec2(1, 0), n, seed), f - vec2(1, 0));
  float c = dot(slope(i + ivec2(0, 1), n, seed), f - vec2(0, 1)), d = dot(slope(i + 1, n, seed), f - 1.);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float cloud(vec2 p, int seed) {
  float sum = 0., size = 1.;
  for (int o = 0; o < 6; o++) { sum += size * waves(p, 4 << o, seed + o); size *= .52; }
  return clamp(.5 + .62 * sum, 0., 1.);
}
void main() {
  vec2 p = gl_FragCoord.xy / 256.;
  color = vec4(cloud(p, 1), cloud(p, 20), hash(ivec2(gl_FragCoord.xy), 40), 1.);
}`,L=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D noise, land, word;
uniform vec2 view;
uniform float density, time;
uniform vec4 photo;                         // where the photo lies: x, y, width, height
uniform vec3 moon;                          // x, y, radius
uniform vec2 castle;
uniform vec4 title;                         // box of the picture with the letters
uniform float day, moonlight, veil, burn, flare, embers;
uniform vec3 spark[7];                      // the ember and its trail: x, y, brightness
out vec4 color;

const vec3 CREAM = vec3(.945, .937, .875);
const vec3 HONEY = vec3(.98, .66, .22);
const vec3 AMBER = vec3(.78, .27, .05);

/** Like smoothstep, but it may also run downwards, from the larger to the smaller number. */
float fade(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }

/** Dense mist at a point, 0 to 1. Slow streams push each other, so it curls instead of sliding. */
float mist(vec2 p, float layer) {
  vec2 bend = texture(noise, p * .21 + vec2(time * .012, -time * .008) + layer).rg - .5;
  float broad = texture(noise, p * .34 + bend * .42 + vec2(time * .021 * (1. + layer), time * .006)).r;
  float fine = texture(noise, p * .95 - bend * .5 + vec2(time * .034, -time * .015) + layer * 3.).g;
  return broad * .72 + fine * .28;
}

float glowing(vec2 p, float cell, float speed, float seed, out float near) {
  vec2 q = p / cell;
  q.y += time * speed;
  q.x += .32 * sin(time * 1.1 + q.y * 1.7 + seed);
  ivec2 id = ivec2(floor(q)) * ivec2(19, 37) + int(seed * 100.);
  vec4 r = texelFetch(noise, id & 255, 0);
  float pick = fract(r.b * 7.13 + seed);
  vec2 middle = .5 + (vec2(fract(r.b * 91.7), fract(r.b * 57.3)) - .5) * .6;
  near = length((fract(q) - middle) * cell);
  return step(.62, pick) * (.45 + .55 * sin(time * (2. + 3. * pick) + pick * 40.));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, view.y * density - gl_FragCoord.y) / density;
  float unit = clamp(view.x * .75, 460., 1100.);
  vec2 s = p / unit;
  vec3 ground = texture(land, (p - photo.xy) / photo.zw).rgb;
  float isCastle = ground.r * (1. - ground.b), isWater = ground.b;
  float height = (p.y - photo.y) / photo.w;
  float waterline = 1. - fade(0., .3, abs(height - WATERLINE));
  float fromMoon = length(p - moon.xy);

  float thick = mist(s, 0.), thin = mist(s * 1.7 + 4., .5);
  // Light falls through the mist from the moon: brighter where it gets thinner in that direction
  vec2 toMoon = normalize(moon.xy - p);
  float relief = thick - texture(noise, (s + toMoon * .05) * .34 + (texture(noise, s * .21 + vec2(time * .012, -time * .008)).rg - .5) * .42 + vec2(time * .021, time * .006)).r * .72 - thin * .28;
  float shine = moonlight * (.13 + 1.1 * exp(-fromMoon / (unit * .36)));

  vec3 sum = vec3(0.);
  float cover = 0.;
  #define OVER(c, a) { float k_ = clamp(a, 0., 1.); sum = mix(sum, c, k_); cover = mix(cover, 1., k_); }

  // 1. A night without light. The moon opens it from its own place outwards.
  float reach = moonlight * 2.6 * unit;
  float open = 1. - fade(reach * .28, reach + 1., fromMoon + (thick - .5) * unit * 1.1);
  OVER(vec3(.004, .035, .03), 1. - open * fade(0., .16, moonlight));
  // A last cloud leaves the moon
  float shut = fade(.36, .62, thick + .55 - moonlight * 1.15) * exp(-pow(fromMoon / (moon.z * 5.), 2.));
  OVER(vec3(.03, .12, .105), shut * .92 * (1. - fade(.75, 1., moonlight)));
  sum += vec3(.55, .74, .66) * exp(-fromMoon / (moon.z * 3.2)) * .5 * moonlight * (1. - moonlight) * 2.;

  // 2. Mist: a bank on the lake behind the castle, and a curtain in front of everything
  vec3 dim = vec3(.012, .085, .074), bright = vec3(.66, .80, .71);
  float light = clamp(shine * (.34 + 4.2 * relief), 0., 1.);
  vec3 tint = mix(dim * (.45 + .75 * moonlight + 1.4 * relief), bright, light);
  float bank = fade(.42, .78, thin + waterline * .34) * waterline * (1. - isCastle);
  OVER(tint, bank * veil * .8);
  // The curtain opens around the castle first, then sinks into the lake
  float away = length((p - castle) * vec2(1., 1.25)) / unit;
  float hole = (1. - veil) * 1.9;
  float curtain = fade(.40, .74, thick * .8 + thin * .2 + .42 * veil - hole * .55 * exp(-away * 1.7) - (1. - veil) * .55 + (height - .5) * .3);
  curtain *= fade(0., .3, veil) * (1. - .75 * exp(-pow(fromMoon / (moon.z * 2.6), 2.)) * moonlight);
  OVER(tint, curtain * .93);

  // 3. The word catches fire from left to right
  vec2 at = (p - title.xy) / title.zw;
  float rough = texture(noise, s * 2.6).r * .7 + texture(noise, s * 7.).g * .3;
  float front = burn * 1.32 - at.x * .92 - (rough - .5) * .34 - .12;
  float inside = step(0., at.x) * step(at.x, 1.) * step(0., at.y) * step(at.y, 1.);
  float letters = texture(word, at).r * inside;
  float lit = fade(0., .05, front);
  float hot = lit * exp(-max(front, 0.) * 6.5);
  float halo = 0.;
  vec2 soft = clamp(at, 0., 1.);
  float outside = exp(-length((at - soft) * title.zw) / 26.);
  halo += textureLod(word, soft, 3.).r * .30 + textureLod(word, soft, 4.4).r * .5 + textureLod(word, soft, 5.6).r * .8;
  float wave = fade(-.1, .06, front) * exp(-max(front, 0.) * 3.4);
  sum += mix(AMBER, HONEY, .45) * halo * outside * wave * 1.15;
  // Its light on the mist around it and, in streaks, on the water below
  float frontX = title.x + title.z * clamp((burn * 1.32 - .12) / .92, 0., 1.);
  vec2 torch = vec2(p.x - frontX, (p.y - title.y - title.w * .5) * 1.35);
  float around = exp(-length(torch) / (unit * .17));
  sum += mix(AMBER, HONEY, around) * around * flare * (.10 + .55 * fade(.35, .75, thin)) * (1. - .55 * isWater);
  float ripple = texture(noise, vec2(p.x / unit * 1.3, p.y / unit * 15.) + vec2(time * .02, time * .1)).g;
  sum += HONEY * isWater * flare * .42 * fade(.46, .74, ripple) * exp(-abs(p.x - frontX) / (unit * .16)) * exp(-max(0., height - WATERLINE) * 5.);
  vec3 metal = mix(vec3(1., .95, .8), HONEY, fade(.0, .1, front));
  metal = mix(metal, mix(AMBER, HONEY, .75), fade(.08, .3, front));
  metal = mix(metal, CREAM, fade(.24, .62, front));
  OVER(metal, letters * lit);
  sum += HONEY * letters * hot * .5;

  // 4. Embers
  if (embers > 0.) {
    float zone = exp(-pow((p.x - title.x - title.z * .5) / (title.z * .62), 2.)) * fade(title.y + title.w * 1.1, title.y + title.w * .4, p.y) * fade(title.y - unit * .52, title.y, p.y);
    for (int i = 0; i < 3; i++) {
      float near, n = float(i);
      float on = glowing(p, 44. + n * 23., 1.5 - n * .34, 1.7 + n * 2.3, near);
      float size = 1.15 + n * .35;
      sum += mix(AMBER, HONEY, .75) * max(on, 0.) * zone * embers * (1.5 * fade(size, size * .3, near) + .3 * exp(-near / 4.5));
    }
  }
  for (int i = 0; i < 7; i++) {
    float near = length(p - spark[i].xy), big = i == 0 ? 1.9 : 1.6 - float(i) * .15;
    sum += spark[i].z * (vec3(1., .86, .55) * fade(big, big * .3, near) + HONEY * (i == 0 ? .42 * exp(-near / 13.) + .12 * exp(-near / 60.) : .1 * exp(-near / 5.)));
  }

  // 5. The bright page, eaten by smoke from its edges
  if (day < 1.) {
    vec2 c = (p / view - .5) * vec2(1.05, 1.15);
    float hold = (1. - length(c) * 1.3) * .86 + (thick - .5) * .8 + (thin - .5) * .3;
    float edge = day * 1.98 - .96;
    float left = fade(edge - .1, edge + .62, hold);
    // Bright paper, then grey-green smoke, then nothing
    // DAY MOON: the pale one of the wait (night-hero.css), until the smoke covers it. It pales first, or it would
    // be a dark coin where the mist of the wait still lies above it
    vec3 pale = mix(vec3(.890, .910, .847), vec3(.827, .863, .796), fade(.4, 1.2, length(p - moon.xy + moon.z * vec2(.1, .16)) / moon.z));
    vec3 page = mix(CREAM, pale, fade(moon.z + .7, moon.z - .7, fromMoon) * (1. - fade(.24, .5, day)));
    vec3 paper = mix(vec3(.10, .19, .16), page, fade(.38, .98, left));
    OVER(paper, fade(0., .62, left));
  }
  // Fine grain, so that the dark never shows steps
  sum += (texture(noise, gl_FragCoord.xy / 256. + time).b - .5) * .011 * cover;
  color = vec4(max(sum, 0.), cover);
}`;var R=class n{constructor(o,t,e){this.gl=o;this.canvas=t;this.parallel=o.getExtension("KHR_parallel_shader_compile"),this.noise=this.build(N),this.night=this.build(L.replaceAll("WATERLINE",e.toFixed(4)))}parallel;noise;night;places=new Map;static create(o,t){let e=o.getContext("webgl2",{premultipliedAlpha:!0,antialias:!1,depth:!1,failIfMajorPerformanceCaveat:!0});if(!e)return null;let r=e.getExtension("WEBGL_debug_renderer_info"),i=String(e.getParameter(r?r.UNMASKED_RENDERER_WEBGL:e.RENDERER));return/swiftshader|llvmpipe|software|basic render/i.test(i)?(P(e,o),null):new n(e,o,t)}get compiled(){let{gl:o,parallel:t}=this;return[this.noise,this.night].every(e=>!t||o.getProgramParameter(e,t.COMPLETION_STATUS_KHR)===!0)}prepare(o,t){let{gl:e}=this;for(let l of[this.noise,this.night])if(!e.getProgramParameter(l,e.LINK_STATUS))return!1;e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);let r=this.texture(0,e.REPEAT);e.texStorage2D(e.TEXTURE_2D,9,e.RGBA8,256,256);let i=e.createFramebuffer();return e.bindFramebuffer(e.FRAMEBUFFER,i),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,r,0),e.viewport(0,0,256,256),e.useProgram(this.noise),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.deleteFramebuffer(i),e.generateMipmap(e.TEXTURE_2D),this.texture(1,e.CLAMP_TO_EDGE),e.texImage2D(e.TEXTURE_2D,0,e.RGB8,e.RGB,e.UNSIGNED_BYTE,o),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),this.setWord(t),e.useProgram(this.night),["noise","land","word"].forEach((l,c)=>e.uniform1i(this.at(l),c)),e.getError()===e.NO_ERROR}setWord(o){let{gl:t}=this;this.texture(2,t.CLAMP_TO_EDGE),t.texImage2D(t.TEXTURE_2D,0,t.R8,t.RED,t.UNSIGNED_BYTE,o),t.generateMipmap(t.TEXTURE_2D)}draw(o,t,e){let{gl:r,canvas:i}=this,{view:l,density:c,photo:s,title:a}=o,[f,h]=[Math.round(l.w*c),Math.round(l.h*c)];(i.width!==f||i.height!==h)&&([i.width,i.height]=[f,h]),r.viewport(0,0,f,h),r.uniform2f(this.at("view"),l.w,h/c),r.uniform1f(this.at("density"),c),r.uniform1f(this.at("time"),e),r.uniform4f(this.at("photo"),s.x,s.y,s.w,s.h),r.uniform3fv(this.at("moon"),o.moon),r.uniform2fv(this.at("castle"),o.castle),r.uniform4f(this.at("title"),a.x,a.y,a.w,a.h);for(let m of["day","moonlight","veil","burn","flare","embers"])r.uniform1f(this.at(m),t[m]);r.uniform3fv(this.at("spark[0]"),t.spark),r.drawArrays(r.TRIANGLES,0,3)}async finished(o){let{gl:t}=this,e=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0);if(!e)return;t.flush();let r=new MessageChannel;for(;!o.aborted&&!t.isContextLost()&&t.clientWaitSync(e,0,0)===t.TIMEOUT_EXPIRED;)await new Promise(l=>{r.port1.onmessage=l,r.port2.postMessage(0)});r.port1.close(),t.deleteSync(e)}end(){P(this.gl,this.canvas)}at(o){let t=this.places.get(o);return t===void 0&&this.places.set(o,t=this.gl.getUniformLocation(this.night,o)),t}build(o){let{gl:t}=this,e=t.createProgram();for(let[r,i]of[[t.VERTEX_SHADER,_],[t.FRAGMENT_SHADER,o]]){let l=t.createShader(r);t.shaderSource(l,i),t.compileShader(l),t.attachShader(e,l),t.deleteShader(l)}return t.bindAttribLocation(e,0,"corner"),t.linkProgram(e),e}texture(o,t){let{gl:e}=this,r=e.createTexture();return e.activeTexture(e.TEXTURE0+o),e.bindTexture(e.TEXTURE_2D,r),e.pixelStorei(e.UNPACK_ALIGNMENT,1),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,t),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,t),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),r}};function P(n,o){n.getExtension("WEBGL_lose_context")?.loseContext(),o.remove()}function S(n,o){let t=n.firstChild,e=n.offsetParent;if(!(t instanceof Text)||!e)return null;let r=getComputedStyle(n),i=parseFloat(r.fontSize),l=document.createRange(),s=[...t.data].map((u,T)=>(l.setStart(t,T),l.setEnd(t,T+1),{letter:u,rect:l.getBoundingClientRect()})).filter(({rect:u})=>u.width>0);if(!s.length||s.some(({rect:u})=>u.top!==s[0].rect.top))return null;let a=n.closest("[data-night]").getBoundingClientRect(),f=s[0].rect,h=Math.max(...s.map(({rect:u})=>u.right)),m=i*.35,g={x:f.left-a.left-m,y:f.top-a.top-m,w:h-f.left+2*m,h:f.height+2*m},d=document.createElement("canvas");d.width=Math.ceil(g.w*o),d.height=Math.ceil(g.h*o);let v=d.getContext("2d");v.fillRect(0,0,d.width,d.height),v.scale(d.width/g.w,d.height/g.h),v.fillStyle="#fff",v.font=`${r.fontWeight} ${i}px ${r.fontFamily}`;let{fontBoundingBoxAscent:p,fontBoundingBoxDescent:E}=v.measureText("L"),w=m+(f.height-p-E)/2+p;for(let{letter:u,rect:T}of s)v.fillText(u,T.left-f.left+m,w);return{picture:d,box:g}}var b={dark:1e3,moon:[420,1750],castle:[1e3,2450],window:1900,ember:[2050,2620],burn:[2560,3560],text:3150,title:3480,end:3700},U=2,I=8,D=24,F=60,W=220,H=3,C=7,B=1/1.06;async function Q(n,o,t){if(t.aborted)return null;let e=document.createElement("canvas");e.setAttribute("aria-hidden","true"),e.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0";let r=new Image;r.src=n.photo.land;let i=R.create(e,n.photo.waterline);if(!i)return null;let l=!1;for(e.addEventListener("webglcontextlost",()=>l=!0),t.addEventListener("abort",()=>X(e,()=>i.end()),{once:!0}),await Promise.all([r.decode(),document.fonts.ready,o]);!i.compiled;){if(t.aborted)return null;await new Promise(m=>setTimeout(m,8))}let c=Math.min(U,Math.max(1.5,devicePixelRatio)),s=S(n.heading,c);if(t.aborted||!s||!i.prepare(r,s.picture))return null;let a=1/0,f=O(n,s.box,c,1);for(let m=0;m<6&&a>I;m++){let g=performance.now();i.draw(f,k(2900+m,f),m),await i.finished(t),a=Math.min(a,performance.now()-g)}let h=Math.max(1,c*Math.min(1,Math.sqrt(I/a)));return a*=(h/c)**2,c=h,t.aborted||l||a>D?null:()=>G(n,i,e,s.box,c,t,()=>l)}function G(n,o,t,e,r,i,l){let c=n.stage.clientWidth;return n.stage.append(t),new Promise(s=>{let a=0,f=0,h=0,m=0,g=new Set,d=p=>{g.has(p)||(g.add(p),n.on(p))},v=p=>{if(i.aborted||l()||n.stage.clientWidth!==c||(m++<H&&(a=p),h=f&&p-f>F?h+1:0,f=p,h>3))return s(!1);let E=p-a;if(E>=b.end)return s(!0);let w=B+(1-B)*y(E/b.end);n.picture.style.scale=String(w);let u=O(n,e,r,w);o.draw(u,k(E,u),E/1e3),t.style.opacity="1",d("start"),E>=b.window&&d("window"),E>=b.text&&d("text"),E>=b.title&&d("title"),requestAnimationFrame(v)};requestAnimationFrame(v)})}function O({stage:n,picture:o,photo:t,still:e},r,i,l){let[c,s]=[o.offsetWidth,o.offsetHeight],a={x:o.offsetLeft+e[0]*c*(1-l),y:o.offsetTop+e[1]*s*(1-l),w:c*l,h:s*l},f=([h,m])=>[a.x+h*a.w,a.y+m*a.h];return{view:{w:n.clientWidth,h:n.clientHeight},density:i,photo:a,moon:[...f(t.moon),t.moon[2]*a.w],castle:f(t.castle),title:r,window:f(t.window)}}function k(n,o){let{moon:t,castle:e,ember:r,burn:i}=b,l=x(n,i[0],i[1]),c=x(n,r[0],r[1]),s=[];for(let a=0;a<C;a++){let[f,h]=z(o,A(Math.max(0,c-a*.035))),m=c>0&&n<i[0]+160?1-x(n,i[0],i[0]+160):0;s.push(f,h,m*Math.min(1,c*6)*(1-a/C))}return{day:.2+.8*x(n,0,b.dark),moonlight:y(x(n,t[0],t[1])),veil:1-y(x(n,e[0],e[1])),burn:l*1.62,flare:y(x(n,i[0],i[0]+260))*(1-M(x(n,i[0]+640,b.end))),embers:y(x(n,i[0]+60,i[0]+360))*(1-y(x(n,b.end-560,b.end-40))),spark:s}}function z(n,o){let[t,e]=n.window,{title:r}=n,[i,l]=[r.x+r.w*.06,r.y+r.h*.62],[c,s]=[t*.45+i*.55,Math.min(e,l)-n.view.h*.13],a=1-o;return[a*a*t+2*a*o*c+o*o*i,a*a*e+2*a*o*s+o*o*l]}function X(n,o){if(!n.isConnected||!Number(n.style.opacity))return o();n.animate({opacity:0},{duration:W,fill:"forwards"}).finished.finally(o)}function x(n,o,t){return Math.max(0,Math.min(1,(n-o)/(t-o)))}function y(n){return n*n*(3-2*n)}export{b as TIMES,O as placeOf,k as pose,Q as prepareNight};
