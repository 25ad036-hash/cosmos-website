// Loading screen + shooting stars

const CSS = `
#loader{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:#02030a;color:#e8eeff;transition:opacity .8s ease,visibility .8s;}
#loader.hide{opacity:0;visibility:hidden;}
#loader .l-orbit{position:relative;width:110px;height:110px;border-radius:50%;border:1px solid rgba(76,201,240,.35);
  animation:lspin 2.4s linear infinite;}
#loader .l-orbit:before{content:'';position:absolute;top:-6px;left:50%;width:12px;height:12px;margin-left:-6px;
  border-radius:50%;background:#ff9e00;box-shadow:0 0 16px #ff9e00;}
#loader .l-orbit:after{content:'';position:absolute;inset:34px;border-radius:50%;background:#4cc9f0;
  box-shadow:0 0 30px #4cc9f0;opacity:.85;}
#loader .l-text{font-family:'Orbitron',sans-serif;letter-spacing:.25em;font-size:13px;margin-top:34px;color:#cfd8ff;}
#loader .l-pct{font-family:'Orbitron',sans-serif;font-size:34px;color:#4cc9f0;margin-top:10px;}
@keyframes lspin{to{transform:rotate(360deg);}}
#shooting{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden;}
#shooting i{position:absolute;width:140px;height:2px;border-radius:2px;opacity:0;
  background:linear-gradient(90deg,rgba(255,255,255,0),#fff);box-shadow:0 0 8px rgba(160,210,255,.9);}
`;

function loader() {
    const el = document.createElement('div');
    el.id = 'loader';
    el.innerHTML = '<div class="l-orbit"></div><div class="l-text">PREPARING FOR LAUNCH...</div><div class="l-pct">0%</div>';
    document.body.appendChild(el);
    const pct = el.querySelector('.l-pct');

    let loaded = document.readyState === 'complete';
    window.addEventListener('load', () => { loaded = true; });
    const t0 = performance.now();
    let p = 0;

    function tick(now) {
        const target = loaded ? 100 : 88;
        p += (target - p) * 0.06;
        pct.textContent = Math.min(100, Math.round(p)) + '%';
        if (loaded && p > 99 && now - t0 > 1600) {
            pct.textContent = '100%';
            el.classList.add('hide');
            setTimeout(() => el.remove(), 1000);
            return;
        }
        requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    setTimeout(() => { loaded = true; }, 8000); // never get stuck
}

function shootingStars() {
    const box = document.createElement('div');
    box.id = 'shooting';
    document.body.appendChild(box);

    function spawn() {
        if (!document.hidden && window.scrollY < window.innerHeight * 0.8) {
            const s = document.createElement('i');
            s.style.left = Math.random() * 70 + '%';
            s.style.top = Math.random() * 35 + '%';
            box.appendChild(s);
            const dx = 380 + Math.random() * 220;
            const dy = dx * 0.7;
            const a = s.animate(
                [
                    { opacity: 0, transform: 'translate(0,0) rotate(35deg)' },
                    { opacity: 1, offset: 0.2 },
                    { opacity: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(35deg)' },
                ],
                { duration: 900 + Math.random() * 500, easing: 'ease-in' }
            );
            a.onfinish = () => s.remove();
        }
        setTimeout(spawn, 2500 + Math.random() * 3500);
    }
    setTimeout(spawn, 3000);
}

const style = document.createElement('style');
style.textContent = CSS;
document.head.appendChild(style);
loader();
shootingStars();