// The light behind the circle. Vermilion on the side of the circle your key
// is on and cobalt across from it, over warm black. It swells when a chord sounds.
// It only draws while something moves: at rest it costs nothing.
const Light = (() => {
  const c = document.getElementById('light');
  const gl = c.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = -40, to = -40, glow = 0, on = .55, onTo = .55, t = 3, raf = 0, last = 0, u = {};

  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;
      uniform vec2 res, mid; uniform float ang, glow, on, t;
      float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec2 dir(float a){ return vec2(sin(a), cos(a)); }
      float pool(vec2 v, vec2 c, float k){ vec2 d = v - c; return exp(-dot(d, d) * k); }
      void main(){
        vec2 v = (gl_FragCoord.xy - mid) / min(res.x, res.y);
        v += .07 * vec2(sin(v.y * 3.1 + t * .5), sin(v.x * 2.7 - t * .43));
        v.x /= max(1., res.x / res.y * .82);        // on a wide window the pools stretch with it
        float side = 1. - .34 * abs(sin(ang)) * step(res.y, res.x);   // dimmer when it falls behind the words
        // Each colour cancels the other where they overlap, so they meet through black.
        float warm = pool(v, dir(ang) * .50, 2.9) * (.46 * on + .20 * glow) * side;
        float cold = pool(v, dir(ang + 3.35) * .66, 2.5) * (.60 * on + .10 * glow);
        float d = warm - cold * .62, far = cold - warm * 1.5;
        vec3 col = vec3(.058, .046, .046);
        col += vec3(1.00, .215, .085) * max(d, 0.);
        col += vec3(.050, .235, .860) * max(far, 0.);
        col *= 1. - .22 * dot(v, v);
        col += (grain(gl_FragCoord.xy) - .5) * .010;
        gl_FragColor = vec4(max(col, 0.), 1.);
      }`));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['res', 'mid', 'ang', 'glow', 'on', 't'].forEach(n => { u[n] = gl.getUniformLocation(p, n); });
  } else c.remove();

  function draw() {
    if (!gl) return;
    gl.uniform1f(u.ang, at * Math.PI / 180); gl.uniform1f(u.glow, glow); gl.uniform1f(u.on, on); gl.uniform1f(u.t, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function loop(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    if (now - last < 30) { raf = requestAnimationFrame(loop); return; }      // 30 fps is plenty for light
    last = now;
    at += (to - at) * (1 - Math.exp(-dt * 4.2)); on += (onTo - on) * (1 - Math.exp(-dt * 4)); glow *= Math.exp(-dt * 2.3); t += dt;
    draw();
    if (Math.abs(to - at) > .15 || Math.abs(onTo - on) > .005 || glow > .012) raf = requestAnimationFrame(loop);
  }
  function wake() {
    if (!gl) return;
    if (calm.matches) { at = to; on = onTo; glow = 0; draw(); return; }
    if (!raf) { last = performance.now() - 34; raf = requestAnimationFrame(loop); }
  }
  function fit() {
    if (!gl) return;
    const s = .6, H = c.clientHeight; c.width = Math.round(innerWidth * s); c.height = Math.round(H * s);
    const r = document.querySelector('.disc').getBoundingClientRect();
    gl.viewport(0, 0, c.width, c.height); gl.uniform2f(u.res, c.width, c.height);
    gl.uniform2f(u.mid, (r.left + r.width / 2) * s, (H - r.top - r.height / 2) * s);
    draw();
  }
  addEventListener('resize', fit);
  return {
    fit,
    aim(deg) { let d = (deg - to) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; to += d; onTo = 1; wake(); },
    rest() { onTo = .55; wake(); },
    hit() { glow = 1; wake(); },
  };
})();
