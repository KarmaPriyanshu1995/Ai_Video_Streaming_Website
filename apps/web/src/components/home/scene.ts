/**
 * Draws the hero's two photographs as a room with depth: near things move more than far ones
 * when the pointer moves or the camera pushes in, with live steam and rain on top. It reads the
 * pictures already on the page, so nothing is downloaded twice, and it needs no 3D library.
 */
export interface Camera {
  /** 1 is the whole scene; more is closer. */
  zoomWide: number;
  zoomClose: number;
  /** 0 shows the wide picture, 1 the close one. */
  mix: number;
  x: number;
  y: number;
}

export interface Shot {
  image: HTMLImageElement;
  /** The part of the picture kept in view when the screen has another shape, like object-position. */
  focus: [number, number];
  /** Middle of the glass's rim, and the rim's half width, as fractions of the picture's width. */
  rim: [number, number, number];
}

const VERTEX = `attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; v.y = 1.-v.y; gl_Position = vec4(p,0.,1.); }`;

const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform sampler2D wide, close, depth;
uniform vec2 screen, wideSize, closeSize, wideFocus, closeFocus, mouse;
uniform vec3 wideRim, closeRim;
uniform float zoomWide, zoomClose, blend, time;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }

vec2 cover(vec2 uv, vec2 size, vec2 focus){
  float s = screen.x/screen.y, t = size.x/size.y;
  return focus + (uv-focus)*(s < t ? vec2(s/t, 1.) : vec2(1., t/s));
}
float steam(vec2 uv, vec2 size, vec3 rim){
  vec2 q = vec2(uv.x-rim.x, (rim.y-uv.y)*size.y/size.x) / rim.z;   // 1 = half the rim
  if (q.y < -.25 || q.y > 5.5) return 0.;
  float sway = (fbm(vec2(q.y*.7 - time*.28, 1.)) - .5) * q.y * .9;
  float x = q.x - sway;
  float body = exp(-x*x / (.28 + q.y*.16));
  float curl = fbm(vec2(x*1.5, q.y*.85 - time*.42) + fbm(vec2(x*2., q.y - time*.3))*1.5);
  return body * smoothstep(.38, .82, curl) * smoothstep(-.25, .5, q.y) * (1.-smoothstep(1.6, 5.2, q.y));
}
float rain(vec2 uv){
  uv.x += uv.y*.06;
  float sum = 0.;
  for (float i = 0.; i < 2.; i++) {
    vec2 p = uv * vec2(70.+i*60., 2.6+i);
    float column = hash(vec2(floor(p.x), i));
    p.y -= time*(3.2+column*2.);
    float drop = hash(vec2(floor(p.x), floor(p.y)));
    sum += step(.86, drop) * smoothstep(.0, .5, fract(p.y)) * step(fract(p.y), .55) * smoothstep(.5, .1, abs(fract(p.x)-.5));
  }
  return sum;
}
void main(){
  vec3 color = vec3(0.);
  if (blend < 1.) {
    vec2 uv = cover(v, wideSize, wideFocus);
    vec2 middle = vec2(wideRim.x, wideRim.y+.1);
    float d = .46;
    vec2 at = uv;
    for (int i = 0; i < 3; i++) {
      at = middle + (uv-middle) / (1.+(zoomWide-1.)*(.94+d*.12)) - mouse*(d-.46)*.05;
      d = texture2D(depth, at).r;
    }
    vec3 c = texture2D(wide, at).rgb;
    c += vec3(.55,.68,.72) * rain(at*vec2(wideSize.x/wideSize.y,1.)) * (1.-smoothstep(.02,.2,d)) * .1;
    c += (1.-c) * vec3(1.,.86,.66) * steam(at, wideSize, wideRim) * .5;
    color = c * (1.-blend);
  }
  if (blend > 0.) {
    vec2 uv = cover(v, closeSize, closeFocus);
    vec2 middle = closeRim.xy;
    vec2 at = middle + (uv-middle)/zoomClose - mouse*(uv.y-closeRim.y)*.03;
    vec3 c = texture2D(close, at).rgb;
    c += (1.-c) * vec3(1.,.86,.66) * steam(at, closeSize, closeRim) * .4;
    color += c * blend;
  }
  gl_FragColor = vec4(color, 1.);
}`;

/** Starts drawing, or returns null when this browser can't. The caller keeps the plain pictures then. */
export function startScene(
  canvas: HTMLCanvasElement,
  wide: Shot,
  close: Shot,
  depth: HTMLImageElement,
  camera: Camera,
): (() => void) | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  [wide.image, close.image, depth].forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  });
  gl.uniform1i(at('wide'), 0);
  gl.uniform1i(at('close'), 1);
  gl.uniform1i(at('depth'), 2);
  for (const [name, shot] of [['wide', wide], ['close', close]] as const) {
    gl.uniform2f(at(`${name}Size`), shot.image.naturalWidth, shot.image.naturalHeight);
    gl.uniform2f(at(`${name}Focus`), ...shot.focus);
    gl.uniform3f(at(`${name}Rim`), ...shot.rim);
  }
  const u = {
    screen: at('screen'),
    mouse: at('mouse'),
    zoomWide: at('zoomWide'),
    zoomClose: at('zoomClose'),
    blend: at('blend'),
    time: at('time'),
  };

  let sharpness = Math.min(window.devicePixelRatio || 1, 1.5);
  let frame = 0;
  let last = 0;
  let slow = 0;
  let x = 0;
  let y = 0;
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    // A phone that can't keep up gets fewer pixels, not fewer frames.
    slow = now - last > 26 && now - last < 200 ? slow + 1 : Math.max(0, slow - 1);
    last = now;
    if (slow > 20 && sharpness > 0.6) {
      sharpness *= 0.75;
      slow = 0;
    }
    const width = Math.round(canvas.clientWidth * sharpness);
    const height = Math.round(canvas.clientHeight * sharpness);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    x += (camera.x - x) * 0.06;
    y += (camera.y - y) * 0.06;
    gl.uniform2f(u.screen, width, height);
    gl.uniform2f(u.mouse, x, y);
    gl.uniform1f(u.zoomWide, camera.zoomWide);
    gl.uniform1f(u.zoomClose, camera.zoomClose);
    gl.uniform1f(u.blend, camera.mix);
    gl.uniform1f(u.time, (now / 1000) % 600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Nothing is drawn while the scene is off the screen.
  const watcher = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(draw);
  });
  watcher.observe(canvas);

  return () => {
    watcher.disconnect();
    cancelAnimationFrame(frame);
  };
}
