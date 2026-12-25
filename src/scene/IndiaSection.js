// Indian space missions section

const CSS = `
#india{position:relative;padding:clamp(70px,10vh,120px) clamp(16px,5vw,72px);background:linear-gradient(#02030a,#07091c 50%,#02030a);color:#e8eeff;}
#india .i-wrap{max-width:1100px;margin:0 auto;}
#india .i-tag{font-family:'Orbitron',sans-serif;font-size:12px;letter-spacing:.3em;color:#ff9e00;margin:0 0 8px;}
#india h2{font-family:'Orbitron',sans-serif;font-size:clamp(28px,4.5vw,50px);margin:0 0 12px;
  background:linear-gradient(90deg,#ff9e00,#fff 50%,#3ddc97);-webkit-background-clip:text;background-clip:text;color:transparent;}
#india .i-intro{margin:0 0 36px;color:#cfd8ff;max-width:640px;line-height:1.6;}
#india .i-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;}
#india .i-card{padding:24px;border-radius:20px;background:rgba(6,10,28,.65);border:1px solid rgba(255,158,0,.28);
  box-shadow:0 0 30px rgba(255,158,0,.08);opacity:0;transform:translateY(20px);transition:all .6s ease;}
#india .i-card.in{opacity:1;transform:none;}
#india .i-card:hover{border-color:#ff9e00;box-shadow:0 0 36px rgba(255,158,0,.25);}
#india .i-year{display:inline-block;font-family:'Orbitron',sans-serif;font-size:12px;color:#02030a;
  background:linear-gradient(90deg,#ff9e00,#ffd166);border-radius:999px;padding:4px 12px;margin-bottom:12px;}
#india .i-card h3{font-family:'Orbitron',sans-serif;font-size:20px;margin:0 0 6px;color:#fff;}
#india .i-sub{font-size:13px;color:#4cc9f0;margin:0 0 12px;letter-spacing:.04em;}
#india .i-card p{margin:0;color:#cfd8ff;line-height:1.55;font-size:15px;}
`;

const MISSIONS = [
    ['2008', 'Chandrayaan-1', 'India’s first Moon mission', 'Its Moon Impact Probe and instruments helped confirm the presence of water molecules on the lunar surface.'],
    ['2014', 'Mangalyaan (MOM)', 'Mars Orbiter Mission', 'India reached Mars orbit on its very first attempt, at a famously low cost, becoming the first Asian nation to do so.'],
    ['2023', 'Chandrayaan-3', 'Landing near the Moon’s south pole', 'On 23 August 2023, India became the first country to land near the lunar south pole, and the fourth to soft-land on the Moon.'],
    ['2023', 'Aditya-L1', 'India’s first solar mission', 'It studies the Sun from a point called Lagrange point 1, about 1.5 million km from Earth.'],
    ['Upcoming', 'Gaganyaan', 'India’s human spaceflight programme', 'Aims to send Indian astronauts to low Earth orbit and bring them back safely.'],
];

function init() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const cards = MISSIONS.map((m) =>
        '<article class="i-card"><span class="i-year">' + m[0] + '</span><h3>' + m[1] + '</h3><p class="i-sub">' + m[2] +
        '</p><p>' + m[3] + '</p></article>').join('');

    const section = document.createElement('section');
    section.id = 'india';
    section.innerHTML =
        '<div class="i-wrap"><p class="i-tag">MADE IN INDIA</p><h2>India in Space</h2>' +
        '<p class="i-intro">From the Moon to Mars to the Sun, ISRO’s missions show what smart engineering can achieve.</p>' +
        '<div class="i-grid">' + cards + '</div></div>';

    const quiz = document.getElementById('quiz');
    const footer = document.querySelector('main > footer') || document.querySelector('footer');
    if (quiz && quiz.parentNode) quiz.parentNode.insertBefore(section, quiz);
    else if (footer && footer.parentNode) footer.parentNode.insertBefore(section, footer);
    else (document.querySelector('main') || document.body).appendChild(section);

    const items = [...section.querySelectorAll('.i-card')];
    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (!e.isIntersecting) return;
            io.unobserve(e.target);
            setTimeout(() => e.target.classList.add('in'), items.indexOf(e.target) * 120);
        });
    }, { threshold: 0.15 });
    items.forEach((c) => io.observe(c));
}

init();