// Quiz: 6 questions, instant feedback, progress bar, score, retry

const CSS = `
#quiz{position:relative;padding:clamp(70px,10vh,120px) clamp(16px,5vw,72px);background:#02030a;color:#e8eeff;}
#quiz .q-box{max-width:760px;margin:0 auto;padding:clamp(22px,4vw,40px);border-radius:24px;
  background:rgba(6,10,28,.6);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border:1px solid rgba(76,201,240,.3);box-shadow:0 0 50px rgba(123,47,247,.18);}
#quiz .q-tag{font-family:'Orbitron',sans-serif;font-size:12px;letter-spacing:.3em;color:#ff9e00;margin:0 0 8px;}
#quiz h2{font-family:'Orbitron',sans-serif;font-size:clamp(26px,4vw,44px);margin:0 0 22px;
  background:linear-gradient(90deg,#fff,#4cc9f0);-webkit-background-clip:text;background-clip:text;color:transparent;}
#quiz .q-bar{height:6px;border-radius:6px;background:rgba(255,255,255,.1);margin-bottom:22px;overflow:hidden;}
#quiz .q-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4cc9f0,#7b2ff7);transition:width .4s;}
#quiz .q-count{font-size:13px;color:#aab6e6;margin-bottom:8px;}
#quiz .q-text{font-size:clamp(18px,2.2vw,24px);line-height:1.4;margin:0 0 20px;}
#quiz .q-opts{display:grid;gap:10px;}
#quiz .q-opts button{font:inherit;font-size:16px;text-align:left;color:#e8eeff;background:rgba(255,255,255,.05);
  border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:14px 18px;cursor:pointer;transition:all .2s;}
#quiz .q-opts button:hover:not(:disabled){border-color:#4cc9f0;background:rgba(76,201,240,.12);}
#quiz .q-opts button.right{border-color:#3ddc97;background:rgba(61,220,151,.18);}
#quiz .q-opts button.wrong{border-color:#ff5d6c;background:rgba(255,93,108,.18);}
#quiz .q-msg{min-height:24px;margin:16px 0 0;color:#cfd8ff;font-size:15px;}
#quiz .q-btn{font-family:'Orbitron',sans-serif;letter-spacing:.1em;font-size:14px;text-transform:uppercase;color:#fff;
  background:linear-gradient(90deg,#4cc9f0,#7b2ff7);border:0;border-radius:999px;padding:12px 26px;cursor:pointer;
  margin-top:14px;box-shadow:0 0 18px rgba(76,201,240,.4);}
#quiz .q-score{font-family:'Orbitron',sans-serif;font-size:clamp(40px,7vw,70px);color:#4cc9f0;margin:6px 0;}
`;

const QUESTIONS = [
    ['Which planet is the hottest in our Solar System?', ['Mercury', 'Venus', 'Mars', 'Jupiter'], 1, 'Venus reaches about 464°C because of its thick, toxic atmosphere.'],
    ['About how many Earths could fit inside the Sun?', ['10 thousand', '100 thousand', '1 million', '1 billion'], 2, 'Around one million Earths fit inside the Sun.'],
    ['How far is the Sun from the center of the Milky Way?', ['About 260 light-years', 'About 2,600 light-years', 'About 26,000 light-years', 'About 260,000 light-years'], 2, 'The Sun sits about 26,000 light-years from the galactic center.'],
    ['Which planet rotates on its side?', ['Saturn', 'Uranus', 'Neptune', 'Mars'], 1, 'Uranus is an ice giant tilted onto its side.'],
    ['What can escape from a black hole once it crosses the event horizon?', ['Light', 'Radio waves', 'Heavy stars', 'Nothing'], 3, 'Not even light can escape past the event horizon.'],
    ['Who was the first human in space?', ['Neil Armstrong', 'Yuri Gagarin', 'Buzz Aldrin', 'Rakesh Sharma'], 1, 'Yuri Gagarin orbited Earth in 1961.'],
];

function init() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const section = document.createElement('section');
    section.id = 'quiz';
    section.innerHTML =
        '<div class="q-box"><p class="q-tag">TEST YOURSELF</p><h2>Space Quiz</h2>' +
        '<div class="q-bar"><i></i></div><div class="q-body"></div></div>';

    const footer = document.querySelector('main > footer') || document.querySelector('footer');
    if (footer && footer.parentNode) footer.parentNode.insertBefore(section, footer);
    else (document.querySelector('main') || document.body).appendChild(section);

    const bar = section.querySelector('.q-bar i');
    const body = section.querySelector('.q-body');
    let index = 0;
    let score = 0;

    function el(tag, cls, text) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    }

    function showQuestion() {
        const q = QUESTIONS[index];
        body.textContent = '';
        bar.style.width = (index / QUESTIONS.length) * 100 + '%';
        body.appendChild(el('div', 'q-count', 'Question ' + (index + 1) + ' of ' + QUESTIONS.length));
        body.appendChild(el('p', 'q-text', q[0]));
        const opts = el('div', 'q-opts');
        const msg = el('p', 'q-msg');
        const next = el('button', 'q-btn', index === QUESTIONS.length - 1 ? 'See my score' : 'Next question');
        next.style.display = 'none';
        q[1].forEach((label, i) => {
            const b = el('button', '', label);
            b.type = 'button';
            b.addEventListener('click', () => {
                [...opts.children].forEach((o) => { o.disabled = true; });
                opts.children[q[2]].classList.add('right');
                if (i === q[2]) {
                    score++;
                    msg.textContent = 'Correct! ' + q[3];
                } else {
                    b.classList.add('wrong');
                    msg.textContent = 'Not quite. ' + q[3];
                }
                next.style.display = 'inline-block';
            });
            opts.appendChild(b);
        });
        next.addEventListener('click', () => {
            index++;
            if (index < QUESTIONS.length) showQuestion();
            else showResult();
        });
        body.append(opts, msg, next);
    }

    function showResult() {
        body.textContent = '';
        bar.style.width = '100%';
        const verdict = score === QUESTIONS.length ? 'Perfect! You are a true space explorer.'
            : score >= 4 ? 'Great job, astronaut!'
                : score >= 2 ? 'Good start. Explore the site and try again.'
                    : 'Keep exploring, the universe is big!';
        body.appendChild(el('div', 'q-count', 'Your score'));
        body.appendChild(el('div', 'q-score', score + ' / ' + QUESTIONS.length));
        body.appendChild(el('p', 'q-text', verdict));
        const again = el('button', 'q-btn', 'Retry');
        again.addEventListener('click', () => { index = 0; score = 0; showQuestion(); });
        body.appendChild(again);
    }

    showQuestion();
}

init();