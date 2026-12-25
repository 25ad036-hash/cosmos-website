// Facts: timeline, animated counters, scale of the universe

const CSS = `
#facts{position:relative;padding:clamp(70px,10vh,120px) clamp(16px,5vw,72px);background:linear-gradient(#02030a,#050818 50%,#02030a);color:#e8eeff;}
#facts .f-wrap{max-width:1100px;margin:0 auto;}
#facts .f-tag{font-family:'Orbitron',sans-serif;font-size:12px;letter-spacing:.3em;color:#ff9e00;margin:0 0 8px;}
#facts h2{font-family:'Orbitron',sans-serif;font-size:clamp(28px,4.5vw,50px);margin:0 0 36px;
  background:linear-gradient(90deg,#fff,#4cc9f0);-webkit-background-clip:text;background-clip:text;color:transparent;}
#facts .f-counters{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-bottom:70px;}
#facts .f-card{padding:22px;border-radius:18px;background:rgba(6,10,28,.6);border:1px solid rgba(76,201,240,.25);
  box-shadow:0 0 30px rgba(123,47,247,.12);}
#facts .f-num{font-family:'Orbitron',sans-serif;font-size:clamp(28px,3.6vw,42px);color:#4cc9f0;}
#facts .f-num small{display:block;font-size:13px;color:#ff9e00;letter-spacing:.08em;margin-top:2px;}
#facts .f-card p{margin:10px 0 0;color:#cfd8ff;line-height:1.5;font-size:15px;}
#facts h3{font-family:'Orbitron',sans-serif;font-size:clamp(20px,2.6vw,28px);margin:0 0 28px;color:#fff;}
#facts .f-line{position:relative;margin:0 0 80px;padding-left:34px;}
#facts .f-line:before{content:'';position:absolute;left:9px;top:6px;bottom:6px;width:2px;
  background:linear-gradient(#4cc9f0,#7b2ff7,#ff9e00);}
#facts .f-item{position:relative;margin-bottom:26px;opacity:0;transform:translateX(-18px);transition:all .6s ease;}
#facts .f-item.in{opacity:1;transform:none;}
#facts .f-item:before{content:'';position:absolute;left:-33px;top:5px;width:14px;height:14px;border-radius:50%;
  background:#02030a;border:2px solid #4cc9f0;box-shadow:0 0 12px #4cc9f0;}
#facts .f-when{font-family:'Orbitron',sans-serif;font-size:14px;color:#ff9e00;letter-spacing:.08em;}
#facts .f-what{margin:4px 0 0;font-size:clamp(15px,1.6vw,18px);color:#e8eeff;}
#facts .f-scale{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end;justify-content:space-between;}
#facts .f-s{flex:1 1 150px;text-align:center;opacity:0;transform:translateY(16px);transition:all .6s ease;}
#facts .f-s.in{opacity:1;transform:none;}
#facts .f-dot{margin:0 auto 12px;border-radius:50%;box-shadow:0 0 22px currentColor;background:currentColor;}
#facts .f-s b{display:block;font-family:'Orbitron',sans-serif;font-size:14px;color:#fff;}
#facts .f-s span{font-size:13px;color:#aab6e6;}
`;

const COUNTERS = [
    { to: 2, suffix: 'trillion', label: 'galaxies', text: 'The observable universe holds roughly two trillion galaxies.' },
    { to: 200, suffix: 'billion trillion', label: 'stars (estimated)', text: 'More stars than grains of sand on all of Earth’s beaches.' },
    { to: 93, suffix: 'billion light-years', label: 'across', text: 'The diameter of the observable universe.' },
    { to: 1, suffix: 'million Earths', label: 'fit inside the Sun', text: 'Our Sun is huge, yet it is only an average star.' },
];

const TIMELINE = [
    ['13.8 billion years ago', 'The Big Bang'],
    ['~13.6 billion years ago', 'The first stars ignite'],
    ['~13.2 billion years ago', 'The first galaxies form'],
    ['4.6 billion years ago', 'Our Sun and Solar System form'],
    ['3.8 billion years ago', 'Life begins on Earth'],
    ['1969', 'Humans land on the Moon'],
    ['1990', 'Hubble Space Telescope launched'],
    ['2021', 'James Webb Space Telescope launched'],
];

const SCALE = [
    ['Earth', '12,742 km wide', 10, '#4cc9f0'],
    ['The Sun', '1.39 million km wide', 24, '#ff9e00'],
    ['Solar System', '~9 billion km across', 40, '#7b2ff7'],
    ['Milky Way', '100,000 light-years', 62, '#ff4fa3'],
    ['Observable Universe', '93 billion light-years', 90, '#ffffff'],
];

function build() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const counters = COUNTERS.map((c, i) =>
        '<div class="f-card"><div class="f-num"><span data-to="' + c.to + '">0</span><small>' + c.suffix + ' ' + c.label +
        '</small></div><p>' + c.text + '</p></div>').join('');
    const items = TIMELINE.map((t) =>
        '<div class="f-item"><div class="f-when">' + t[0] + '</div><p class="f-what">' + t[1] + '</p></div>').join('');
    const scale = SCALE.map((s) =>
        '<div class="f-s"><div class="f-dot" style="width:' + s[2] + 'px;height:' + s[2] + 'px;color:' + s[3] + '"></div><b>' +
        s[0] + '</b><span>' + s[1] + '</span></div>').join('');

    const section = document.createElement('section');
    section.id = 'facts';
    section.innerHTML =
        '<div class="f-wrap"><p class="f-tag">UNIVERSE FACTS</p><h2>How big is it all?</h2>' +
        '<div class="f-counters">' + counters + '</div>' +
        '<h3>Timeline of the Universe</h3><div class="f-line">' + items + '</div>' +
        '<h3>Scale of the Universe</h3><div class="f-scale">' + scale + '</div></div>';

    const footer = document.querySelector('main > footer') || document.querySelector('footer');
    if (footer && footer.parentNode) footer.parentNode.insertBefore(section, footer);
    else (document.querySelector('main') || document.body).appendChild(section);
    return section;
}

function countUp(el) {
    const to = Number(el.dataset.to);
    const start = performance.now();
    const dur = 1600;
    const step = (now) => {
        const k = Math.min((now - start) / dur, 1);
        el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function init() {
    const section = build();
    const reveal = (nodes, gap) => {
        nodes.forEach((n, i) => setTimeout(() => n.classList.add('in'), i * gap));
    };
    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (!e.isIntersecting) return;
            const el = e.target;
            io.unobserve(el);
            if (el.classList.contains('f-counters')) el.querySelectorAll('[data-to]').forEach(countUp);
            else if (el.classList.contains('f-line')) reveal([...el.querySelectorAll('.f-item')], 150);
            else if (el.classList.contains('f-scale')) reveal([...el.querySelectorAll('.f-s')], 200);
        });
    }, { threshold: 0.2 });
    section.querySelectorAll('.f-counters, .f-line, .f-scale').forEach((n) => io.observe(n));
}

init();