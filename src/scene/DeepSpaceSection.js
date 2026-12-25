// Deep Space: Milky Way, Black Hole (ray-traced), Supernova

const CSS = `
#deep-space{position:relative;width:100%;height:100vh;min-height:620px;background:#02030a;overflow:hidden;}
#deep-space canvas{position:absolute;inset:0;width:100%;height:100%;display:block;}
#deep-space .ds-panel{position:absolute;left:clamp(16px,5vw,72px);bottom:clamp(96px,15vh,140px);
  max-width:min(460px,calc(100% - 32px));padding:22px 26px;border-radius:20px;
  background:rgba(6,10,28,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border:1px solid rgba(76,201,240,.3);box-shadow:0 0 40px rgba(123,47,247,.18);color:#e8eeff;
  transition:opacity .3s ease,transform .3s ease;}
#deep-space .ds-panel.swap{opacity:0;transform:translateY(10px);}
#deep-space .ds-tag{font-family:'Orbitron',sans-serif;font-size:12px;letter-spacing:.3em;color:#ff9e00;margin:0 0 8px;}
#deep-space .ds-title{font-family:'Orbitron',sans-serif;font-size:clamp(26px,4vw,44px);margin:0 0 10px;
  background:linear-gradient(90deg,#fff,#4cc9f0);-webkit-background-clip:text;background-clip:text;color:transparent;}
#deep-space .ds-text{margin:0;font-size:clamp(15px,1.6vw,18px);line-height:1.6;color:#cfd8ff;}
#deep-space .ds-tabs{position:absolute;left:50%;bottom:clamp(20px,5vh,44px);transform:translateX(-50%);
  display:flex;gap:6px;padding:7px;border-radius:999px;background:rgba(6,10,28,.6);
  backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(76,201,240,.25);}
#deep-space .ds-tabs button{font-family:'Orbitron',sans-serif;font-size:clamp(10px,1.3vw,14px);letter-spacing:.1em;
  text-transform:uppercase;color:#cfd8ff;background:transparent;border:0;padding:10px clamp(10px,2vw,22px);
  border-radius:999px;cursor:pointer;transition:all .25s;white-space:nowrap;}
#deep-space .ds-tabs button:hover{color:#fff;}
#deep-space .ds-tabs button.on{background:linear-gradient(90deg,#4cc9f0,#7b2ff7);color:#fff;box-shadow:0 0 18px rgba(76,201,240,.5);}
`;

const SCENES = [
    {
        btn: 'Milky Way',
        tag: 'DEEP SPACE · 01',
        title: 'The Milky Way',
        text: 'From a dark place far from city lights, our galaxy appears as a glowing river of billions of stars, split by lanes of cosmic dust.',
    },
    {
        btn: 'Black Hole',
        tag: 'DEEP SPACE · 02',
        title: 'Black Hole',
        text: "A black hole's gravity is so strong that not even light can escape once it crosses the event horizon.",
    },
    {
        btn: 'Supernova',
        tag: 'DEEP SPACE · 03',
        title: 'Supernova',
        text: 'When a massive star dies, it explodes as a supernova, forging and scattering the elements that make planets and people.',
    },
];

// ---------- Black hole shader (light paths bent by gravity) ----------
const BH_VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const BH_FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uScale;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++){ v += a * noise(p); p = p * 2.03 + vec2(7.1, 3.7); a *= 0.5; }
  return v;
}

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uScale;

  vec3 ro = vec3(0.0, 2.1, -14.0);
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  float k = 2.6 / length(ro);
  vec3 rd = normalize(fw + (rt * p.x + up * p.y) * k);

  vec3 pos = ro;
  vec3 vel = rd;
  vec3 col = vec3(0.0);
  float T = 1.0;
  bool hit = false;

  for (int i = 0; i < 170; i++){
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    if (r < 1.0){ hit = true; break; }
    if (r > 40.0 && dot(pos, vel) > 0.0) break;

    vec3 h = cross(pos, vel);
    vec3 acc = -1.5 * dot(h, h) * pos / (r2 * r2 * r);
    float dt = clamp(0.06 * r, 0.03, 0.9);
    vel = normalize(vel + acc * dt);
    vec3 np = pos + vel * dt;

    if (pos.y * np.y < 0.0){
      float tt = pos.y / (pos.y - np.y);
      vec3 hp = mix(pos, np, tt);
      float rr = length(hp.xz);
      if (rr > 3.0 && rr < 10.0){
        float edge = smoothstep(3.0, 3.6, rr) * (1.0 - smoothstep(6.5, 10.0, rr));
        float tc = clamp((10.0 - rr) / 7.0, 0.0, 1.0);

        float rot = uTime * 0.5 * pow(3.0 / rr, 1.5);
        float cs = cos(rot), sn = sin(rot);
        vec2 q = mat2(cs, -sn, sn, cs) * hp.xz;
        float n = 0.55 * fbm(q * 1.6) + 0.45 * noise(vec2(rr * 7.0, 1.7));
        n = 0.3 + 1.25 * n;

        vec3 vd = normalize(vec3(-hp.z, 0.0, hp.x));
        float beta = 0.8 * inversesqrt(rr);
        float g = 1.0 / (1.0 - beta * dot(vd, -vel));

        vec3 base = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.86, 0.62), tc * tc);
        float inten = (0.35 + 2.3 * tc * tc) * pow(g, 3.0) * n;
        float a = edge * (0.45 + 0.5 * tc);
        col += T * base * inten * a;
        T *= 1.0 - a * 0.85;
      }
    }
    pos = np;
  }

  float b0 = length(cross(ro, rd));
  if (!hit){
    col += T * vec3(1.0, 0.80, 0.55) * 0.5 * exp(-pow((b0 - 2.68) / 0.07, 2.0));
  }

  col = 1.0 - exp(-col * 1.25);
  float m = max(col.r, max(col.g, col.b));
  float alpha = hit ? 1.0 : clamp(max(1.0 - T, m), 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

function buildDom() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const section = document.createElement('section');
    section.id = 'deep-space';
    const buttons = SCENES.map((s, i) => '<button type="button" data-i="' + i + '">' + s.btn + '</button>').join('');
    section.innerHTML =
        '<canvas></canvas>' +
        '<div class="ds-panel"><p class="ds-tag"></p><h2 class="ds-title"></h2><p class="ds-text"></p></div>' +
        '<div class="ds-tabs">' + buttons + '</div>';

    const footer = document.querySelector('main > footer') || document.querySelector('footer');
    if (footer && footer.parentNode) {
        footer.parentNode.insertBefore(section, footer);
    } else {
        (document.querySelector('main') || document.body).appendChild(section);
    }
    return section;
}

function initBlackHoleGL() {
    try {
        const c = document.createElement('canvas');
        const g = c.getContext('webgl', {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false,
            preserveDrawingBuffer: true,
        });
        if (!g) return null;

        const compile = (type, src) => {
            const s = g.createShader(type);
            g.shaderSource(s, src);
            g.compileShader(s);
            if (!g.getShaderParameter(s, g.COMPILE_STATUS)) {
                console.warn('Black hole shader error:', g.getShaderInfoLog(s));
                throw new Error('shader failed');
            }
            return s;
        };

        const prog = g.createProgram();
        g.attachShader(prog, compile(g.VERTEX_SHADER, BH_VERT));
        g.attachShader(prog, compile(g.FRAGMENT_SHADER, BH_FRAG));
        g.linkProgram(prog);
        if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error('link failed');
        g.useProgram(prog);

        const buf = g.createBuffer();
        g.bindBuffer(g.ARRAY_BUFFER, buf);
        g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
        const loc = g.getAttribLocation(prog, 'aPos');
        g.enableVertexAttribArray(loc);
        g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);

        return {
            c,
            g,
            uRes: g.getUniformLocation(prog, 'uRes'),
            uTime: g.getUniformLocation(prog, 'uTime'),
            uScale: g.getUniformLocation(prog, 'uScale'),
        };
    } catch (err) {
        console.warn('Black hole: WebGL not available, using simple fallback.', err);
        return null;
    }
}

function init() {
    const section = buildDom();
    const canvas = section.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const panel = section.querySelector('.ds-panel');
    const tagEl = section.querySelector('.ds-tag');
    const titleEl = section.querySelector('.ds-title');
    const textEl = section.querySelector('.ds-text');
    const tabs = [...section.querySelectorAll('.ds-tabs button')];

    const isMobile = window.matchMedia('(max-width: 768px)').matches;
    const TAU = Math.PI * 2;
    const bh = initBlackHoleGL();

    let W = 0, H = 0, dpr = 1;
    let cx = 0, cy = 0, R = 60, side = 540;
    let stars = [];
    let milky = null;

    const novaCount = isMobile ? 1200 : 2600;
    const nova = [];
    for (let i = 0; i < novaCount; i++) {
        nova.push({
            a: Math.random() * TAU,
            sp: 0.1 + Math.pow(Math.random(), 0.7) * 0.9,
            sd: Math.random(),
            sz: 1 + Math.random() * 2.2,
        });
    }

    // ---------- Stars ----------
    function makeStars() {
        const n = isMobile ? 160 : 380;
        const cols = ['255,255,255', '200,220,255', '255,235,200', '255,210,170'];
        const out = [];
        for (let i = 0; i < n; i++) {
            out.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: 0.4 + Math.random() * 1.1,
                ph: Math.random() * TAU,
                sp: 0.6 + Math.random() * 1.8,
                b: 0.4 + Math.random() * 0.6,
                c: cols[(Math.random() * cols.length) | 0],
            });
        }
        return out;
    }

    function drawStars(t) {
        for (const s of stars) {
            const a = s.b * (0.55 + 0.45 * Math.sin(t * s.sp + s.ph));
            ctx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, TAU);
            ctx.fill();
        }
    }

    // ---------- Milky Way picture (drawn once, then reused) ----------
    function makeMilky() {
        const w = Math.floor(W * dpr);
        const h = Math.floor(H * dpr);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        const k = w / 2048;

        const bandV = (u) => 0.82 - 0.6 * u + 0.05 * Math.sin(u * 7.0 + 0.6);
        const gauss = () => Math.random() + Math.random() + Math.random() + Math.random() - 2;

        g.fillStyle = '#02030a';
        g.fillRect(0, 0, w, h);

        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 260; i++) {
            const u = Math.random();
            const core = Math.exp(-Math.pow((u - 0.52) / 0.3, 2));
            const x = u * w;
            const y = (bandV(u) + gauss() * 0.045) * h;
            const r = (60 + Math.random() * 140) * k * 1.4;
            const R1 = Math.round(150 + 105 * core);
            const G1 = Math.round(165 + 60 * core);
            const B1 = Math.round(215 - 55 * core);
            const a = 0.02 + 0.04 * core;
            const grd = g.createRadialGradient(x, y, 0, x, y, r);
            grd.addColorStop(0, 'rgba(' + R1 + ',' + G1 + ',' + B1 + ',' + a + ')');
            grd.addColorStop(1, 'rgba(' + R1 + ',' + G1 + ',' + B1 + ',0)');
            g.fillStyle = grd;
            g.fillRect(x - r, y - r, r * 2, r * 2);
        }

        {
            const x = 0.52 * w;
            const y = bandV(0.52) * h;
            const r = 380 * k;
            const grd = g.createRadialGradient(x, y, 0, x, y, r);
            grd.addColorStop(0, 'rgba(255,214,150,0.32)');
            grd.addColorStop(0.5, 'rgba(255,190,130,0.10)');
            grd.addColorStop(1, 'rgba(255,190,130,0)');
            g.fillStyle = grd;
            g.fillRect(x - r, y - r, r * 2, r * 2);
        }

        for (let i = 0; i < 6; i++) {
            const u = 0.3 + Math.random() * 0.45;
            const x = u * w;
            const y = (bandV(u) + gauss() * 0.04) * h;
            const r = (50 + Math.random() * 90) * k * 1.4;
            const grd = g.createRadialGradient(x, y, 0, x, y, r);
            grd.addColorStop(0, 'rgba(210,70,100,0.07)');
            grd.addColorStop(1, 'rgba(210,70,100,0)');
            g.fillStyle = grd;
            g.fillRect(x - r, y - r, r * 2, r * 2);
        }

        const grain = isMobile ? 22000 : 70000;
        for (let i = 0; i < grain; i++) {
            const u = Math.random();
            const x = u * w;
            const y = (bandV(u) + gauss() * 0.05) * h;
            const a = 0.12 + Math.random() * 0.6;
            g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,215,' + a + ')' : 'rgba(200,220,255,' + a + ')';
            const s = Math.random() < 0.04 ? 2 * k + 0.5 : Math.max(1, dpr * 0.8);
            g.fillRect(x, y, s, s);
        }
        for (let i = 0; i < 6000; i++) {
            g.fillStyle = 'rgba(220,230,255,' + (0.1 + Math.random() * 0.35) + ')';
            g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
        }

        g.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 70; i++) {
            const u = 0.08 + Math.random() * 0.84;
            const x = u * w;
            const y = (bandV(u) + (Math.random() - 0.5) * 0.05) * h;
            const slope = ((bandV(u + 0.01) - bandV(u)) / 0.01) * (h / w);
            const ang = Math.atan(slope);
            const rx = (80 + Math.random() * 220) * k * 1.4;
            const ry = (10 + Math.random() * 34) * k * 1.4;
            g.save();
            g.translate(x, y);
            g.rotate(ang);
            g.scale(1, ry / rx);
            const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
            const a = 0.25 + Math.random() * 0.4;
            grd.addColorStop(0, 'rgba(3,4,10,' + a + ')');
            grd.addColorStop(1, 'rgba(3,4,10,0)');
            g.fillStyle = grd;
            g.beginPath();
            g.arc(0, 0, rx, 0, TAU);
            g.fill();
            g.restore();
        }
        return c;
    }

    // ---------- Size handling ----------
    function layout() {
        W = Math.max(300, Math.floor(section.clientWidth));
        H = Math.max(300, Math.floor(section.clientHeight));
        dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const wide = W > 800;
        cx = wide ? W * 0.62 : W * 0.5;
        cy = wide ? H * 0.46 : H * 0.3;
        R = Math.min(W, H) * (wide ? 0.12 : 0.09);
        side = R * 9;

        if (bh) {
            const gs = Math.max(160, Math.min(isMobile ? 380 : 560, Math.round(side * dpr)));
            bh.c.width = gs;
            bh.c.height = gs;
        }

        stars = makeStars();
        milky = makeMilky();
    }

    // ---------- Scene 1: Milky Way ----------
    function drawMilky(t) {
        ctx.fillStyle = '#02030a';
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(1.03, 1.03);
        ctx.translate(-W / 2 + Math.sin(t * 0.08) * 6, -H / 2);
        ctx.drawImage(milky, 0, 0, W, H);
        ctx.restore();
        drawStars(t);
    }

    // ---------- Scene 2: Black hole ----------
    function drawBlackHole(t) {
        ctx.fillStyle = '#02030a';
        ctx.fillRect(0, 0, W, H);
        drawStars(t);

        // soft warm glow in the surrounding space
        const glow = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 7);
        glow.addColorStop(0, 'rgba(255,140,40,0.20)');
        glow.addColorStop(0.5, 'rgba(255,110,30,0.06)');
        glow.addColorStop(1, 'rgba(255,110,30,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        if (bh) {
            const g = bh.g;
            const gs = bh.c.width;
            g.viewport(0, 0, gs, gs);
            g.clearColor(0, 0, 0, 0);
            g.clear(g.COLOR_BUFFER_BIT);
            g.uniform2f(bh.uRes, gs, gs);
            g.uniform1f(bh.uTime, t % 600);
            g.uniform1f(bh.uScale, gs / 9);
            g.drawArrays(g.TRIANGLES, 0, 3);

            const x = cx - side / 2;
            const y = cy - side / 2;

            // bloom (soft glow around the bright parts)
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.filter = 'blur(' + Math.max(4, R * 0.12).toFixed(1) + 'px)';
            ctx.globalAlpha = 0.85;
            ctx.drawImage(bh.c, x, y, side, side);
            ctx.restore();

            // sharp image
            ctx.drawImage(bh.c, x, y, side, side);
        } else {
            // simple fallback if WebGL is not available
            ctx.beginPath();
            ctx.arc(cx, cy, R, 0, TAU);
            ctx.fillStyle = '#000';
            ctx.fill();
            ctx.lineWidth = Math.max(2, R * 0.06);
            ctx.strokeStyle = 'rgba(255,215,160,0.95)';
            ctx.shadowColor = 'rgba(255,150,40,1)';
            ctx.shadowBlur = R * 0.5;
            ctx.beginPath();
            ctx.arc(cx, cy, R * 1.04, 0, TAU);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }
    }

    // ---------- Scene 3: Supernova ----------
    function drawSupernova(t, lt) {
        ctx.fillStyle = '#02030a';
        ctx.fillRect(0, 0, W, H);
        drawStars(t);

        const period = 10;
        const p = (lt % period) / period;
        const maxR = Math.min(W, H) * 0.6;

        if (p < 0.14) {
            const q = p / 0.14;
            const rad = R * (0.35 + q * 0.5) * (1 + 0.12 * Math.sin(q * 40));
            const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 4);
            gr.addColorStop(0, 'rgba(255,255,255,1)');
            gr.addColorStop(0.25, 'rgba(170,200,255,' + (0.5 + 0.4 * q).toFixed(2) + ')');
            gr.addColorStop(1, 'rgba(80,120,255,0)');
            ctx.fillStyle = gr;
            ctx.fillRect(cx - rad * 4, cy - rad * 4, rad * 8, rad * 8);
            return;
        }

        const q = (p - 0.14) / 0.86;
        const e = 1 - Math.pow(1 - q, 2.2);
        ctx.globalCompositeOperation = 'lighter';

        const cloudR = Math.max(1, maxR * e);
        const cloud = ctx.createRadialGradient(cx, cy, 0, cx, cy, cloudR);
        cloud.addColorStop(0, 'rgba(255,170,80,' + (0.35 * (1 - q)).toFixed(3) + ')');
        cloud.addColorStop(0.6, 'rgba(160,70,220,' + (0.18 * (1 - q)).toFixed(3) + ')');
        cloud.addColorStop(1, 'rgba(60,120,255,0)');
        ctx.fillStyle = cloud;
        ctx.fillRect(0, 0, W, H);

        if (q < 0.18) {
            const fa = 1 - q / 0.18;
            const fr = R * (2 + q * 30);
            const fl = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
            fl.addColorStop(0, 'rgba(255,255,255,' + fa.toFixed(3) + ')');
            fl.addColorStop(0.4, 'rgba(255,220,160,' + (fa * 0.5).toFixed(3) + ')');
            fl.addColorStop(1, 'rgba(255,160,60,0)');
            ctx.fillStyle = fl;
            ctx.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
        }

        ctx.lineWidth = 2 + (1 - q) * 10;
        ctx.strokeStyle = 'rgba(140,210,255,' + (0.7 * Math.pow(1 - q, 1.4)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * e * 1.02, 0, TAU);
        ctx.stroke();

        const fade = q < 0.5 ? 1 : Math.max(0, 1 - (q - 0.5) / 0.5);
        for (let i = 0; i < nova.length; i++) {
            const n = nova[i];
            const d = n.sp * e * maxR;
            const x = cx + Math.cos(n.a) * d;
            const y = cy + Math.sin(n.a) * d * 0.9;
            let r, g, b;
            const cool = n.sd > 0.5;
            if (q < 0.2) {
                r = 255; g = 245 - q * 400; b = 210 - q * 700;
            } else if (q < 0.55) {
                const m = (q - 0.2) / 0.35;
                r = 255 - m * (255 - (cool ? 150 : 70));
                g = 165 - m * (165 - (cool ? 70 : 170));
                b = 70 + m * ((cool ? 230 : 240) - 70);
            } else {
                r = cool ? 150 : 70; g = cool ? 70 : 170; b = cool ? 230 : 240;
            }
            const al = fade * (0.4 + 0.6 * n.sd);
            ctx.fillStyle = 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + al.toFixed(3) + ')';
            const sz = n.sz * (1.2 - 0.6 * q);
            ctx.fillRect(x, y, sz, sz);
        }
        ctx.globalCompositeOperation = 'source-over';
    }

    // ---------- Switching scenes ----------
    // ---------- Realistic supernova ----------
    const SN_PERIOD = 12;
    const snSprites = ['255,120,60', '255,80,90', '90,200,255', '170,110,255', '255,200,120'].map((c) => {
        const s = document.createElement('canvas');
        s.width = s.height = 32;
        const g = s.getContext('2d');
        const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
        gr.addColorStop(0, 'rgba(' + c + ',1)');
        gr.addColorStop(0.35, 'rgba(' + c + ',0.35)');
        gr.addColorStop(1, 'rgba(' + c + ',0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 32, 32);
        return s;
    });
    const snParts = [];
    const snCount = isMobile ? 500 : 1100;
    for (let i = 0; i < snCount; i++) {
        const a = Math.random() * TAU;
        snParts.push({
            a,
            lobe: 1 + 0.22 * Math.sin(a * 3 + 1.3) + 0.12 * Math.sin(a * 5),
            shell: 0.5 + Math.pow(Math.random(), 0.6) * 0.5,
            ox: (Math.random() - 0.5) * 0.08,
            oy: (Math.random() - 0.5) * 0.08,
            sz: 10 + Math.random() * 26,
            c: Math.random() < 0.4 ? 0 : (Math.random() * 5) | 0,
            al: 0.15 + Math.random() * 0.45,
        });
    }

    function drawSupernova2(t, lt) {
        ctx.fillStyle = '#02030a';
        ctx.fillRect(0, 0, W, H);
        drawStars(t);

        const p = (lt % SN_PERIOD) / SN_PERIOD;
        const maxR = Math.min(W, H) * 0.55;
        ctx.globalCompositeOperation = 'lighter';

        // 1) the dying star brightens and pulses
        if (p < 0.12) {
            const q = p / 0.12;
            const rad = R * (0.35 + q * 0.35) * (1 + 0.12 * Math.sin(q * 34));
            const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 4);
            gr.addColorStop(0, 'rgba(255,255,255,1)');
            gr.addColorStop(0.2, 'rgba(180,210,255,' + (0.4 + 0.5 * q).toFixed(2) + ')');
            gr.addColorStop(1, 'rgba(80,120,255,0)');
            ctx.fillStyle = gr;
            ctx.fillRect(cx - rad * 4, cy - rad * 4, rad * 8, rad * 8);
            ctx.globalCompositeOperation = 'source-over';
            return;
        }

        // 2) the explosion
        const q = (p - 0.12) / 0.88;
        const e = 1 - Math.pow(1 - q, 2.4);

        // soft glowing gas inside the blast
        const cr = Math.max(2, maxR * e * 1.05);
        const cloud = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
        cloud.addColorStop(0, 'rgba(255,150,70,' + (0.30 * (1 - q * 0.7)).toFixed(3) + ')');
        cloud.addColorStop(0.55, 'rgba(150,70,200,' + (0.14 * (1 - q * 0.7)).toFixed(3) + ')');
        cloud.addColorStop(1, 'rgba(60,120,255,0)');
        ctx.fillStyle = cloud;
        ctx.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);

        // glowing filaments
        const fade = (q < 0.6 ? 1 : Math.max(0, 1 - (q - 0.6) / 0.4)) * Math.min(1, q * 8);
        const sc = Math.max(0.8, R / 70);
        for (let i = 0; i < snParts.length; i++) {
            const n = snParts[i];
            const d = n.shell * n.lobe * e * maxR;
            const x = cx + Math.cos(n.a) * d + n.ox * maxR * e;
            const y = cy + Math.sin(n.a) * d * 0.92 + n.oy * maxR * e;
            const s = n.sz * (0.6 + e) * sc;
            ctx.globalAlpha = n.al * fade;
            ctx.drawImage(snSprites[n.c], x - s / 2, y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;

        // thin glowing shock front
        const r = Math.max(4, maxR * e * 1.02);
        const sa = Math.pow(1 - q, 1.3);
        const ring = ctx.createRadialGradient(cx, cy, r * 0.86, cx, cy, r * 1.05);
        ring.addColorStop(0, 'rgba(120,200,255,0)');
        ring.addColorStop(0.75, 'rgba(120,200,255,' + (0.28 * sa).toFixed(3) + ')');
        ring.addColorStop(0.93, 'rgba(215,240,255,' + (0.8 * sa).toFixed(3) + ')');
        ring.addColorStop(1, 'rgba(120,200,255,0)');
        ctx.fillStyle = ring;
        ctx.fillRect(cx - r * 1.1, cy - r * 1.1, r * 2.2, r * 2.2);

        // white flash with light rays at the start
        if (q < 0.14) {
            const fa = 1 - q / 0.14;
            const fr = R * (1.5 + q * 40);
            const fl = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
            fl.addColorStop(0, 'rgba(255,255,255,' + fa.toFixed(3) + ')');
            fl.addColorStop(0.4, 'rgba(255,225,170,' + (fa * 0.5).toFixed(3) + ')');
            fl.addColorStop(1, 'rgba(255,160,60,0)');
            ctx.fillStyle = fl;
            ctx.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);

            const len = fr * 2.2;
            for (let k = 0; k < 4; k++) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate((k * Math.PI) / 4 + 0.2);
                const lg = ctx.createLinearGradient(-len, 0, len, 0);
                lg.addColorStop(0, 'rgba(255,255,255,0)');
                lg.addColorStop(0.5, 'rgba(255,255,255,' + (fa * 0.6).toFixed(3) + ')');
                lg.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = lg;
                ctx.fillRect(-len, -2, len * 2, 4);
                ctx.restore();
            }
        }

        // small bright remnant (neutron star) at the center
        if (q > 0.08) {
            const pr = R * 0.35 * (1 + 0.15 * Math.sin(t * 9));
            const pg = ctx.createRadialGradient(cx, cy, 0, cx, cy, pr * 3);
            pg.addColorStop(0, 'rgba(230,245,255,0.95)');
            pg.addColorStop(0.3, 'rgba(120,180,255,0.4)');
            pg.addColorStop(1, 'rgba(80,120,255,0)');
            ctx.fillStyle = pg;
            ctx.fillRect(cx - pr * 3, cy - pr * 3, pr * 6, pr * 6);
        }

        ctx.globalCompositeOperation = 'source-over';
    } let scene = 0;
    let t0 = 0;
    let fade = 0;
    let swapTimer = null;

    function setScene(i, first) {
        scene = i;
        t0 = performance.now() / 1000;
        fade = first ? 0 : 1;
        tabs.forEach((b, k) => b.classList.toggle('on', k === i));
        const apply = () => {
            tagEl.textContent = SCENES[i].tag;
            titleEl.textContent = SCENES[i].title;
            textEl.textContent = SCENES[i].text;
            panel.classList.remove('swap');
        };
        if (first) {
            apply();
        } else {
            panel.classList.add('swap');
            clearTimeout(swapTimer);
            swapTimer = setTimeout(apply, 250);
        }
    }

    tabs.forEach((b) => {
        b.addEventListener('click', () => {
            const i = Number(b.dataset.i);
            if (i !== scene) setScene(i, false);
        });
    });

    // ---------- Start ----------
    layout();
    setScene(0, true);

    if (typeof ResizeObserver !== 'undefined') {
        let timer = null;
        new ResizeObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(layout, 150);
        }).observe(section);
    } else {
        window.addEventListener('resize', layout);
    }

    let visible = false;
    if (typeof IntersectionObserver !== 'undefined') {
        new IntersectionObserver((entries) => {
            entries.forEach((e) => { visible = e.isIntersecting; });
        }, { threshold: 0.05 }).observe(section);
    } else {
        visible = true;
    }

    function frame(now) {
        requestAnimationFrame(frame);
        if (!visible || document.hidden) return;
        const t = now / 1000;
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';

        if (scene === 0) drawMilky(t);
        else if (scene === 1) drawBlackHole(t);
        else drawSupernova2(t, t - t0);

        if (fade > 0) {
            ctx.fillStyle = 'rgba(2,3,10,' + fade.toFixed(3) + ')';
            ctx.fillRect(0, 0, W, H);
            fade = Math.max(0, fade - 0.05);
        }
    }
    requestAnimationFrame(frame);
}

init();