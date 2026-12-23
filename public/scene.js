// Зимний вечер в горах: общий фон для экрана зала и телефона
if (!document.body.classList.contains('calm')) {
  const wide = innerWidth > innerHeight, W = wide ? 1600 : 700, H = wide ? 900 : 1400;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Хребет: вершины со светлым левым и теневым правым склоном
  const ridge = (base, h, n, dark, light) => {
    const p = []; for (let i = 0; i <= n * 2; i++) p.push([(i - .5) * W / (n * 2 - 1), base - (i % 2 ? h * (.62 + rnd() * .38) : h * (.12 + rnd() * .22))]);
    let s = `<path d="M${p.map((q) => q.map((v) => v.toFixed(0)).join(' ')).join('L')}L${W + 200} ${H}L-200 ${H}Z" fill="${dark}"/>`;
    for (let i = 1; i < p.length - 1; i += 2) { const [x, y] = p[i], [a, b] = p[i - 1], d = b - y;
      s += `<path d="M${x} ${y}L${a} ${b}L${(a + x) / 2} ${b + d * .5}L${x - d * .06} ${y + d * .78}L${x + d * .1} ${y + d * .5}L${x - d * .03} ${y + d * .28}Z" fill="${light}"/>`; }
    return s;
  };
  const tree = (x, y, h) => { let s = ''; for (let i = 0; i < 5; i++) { const t = y - h + i * h * .165, w = h * (.07 + i * .042), b = t + h * .3; s += `<path d="M${x} ${t}L${x + w} ${b}Q${x} ${b + h * .05} ${x - w} ${b}Z" fill="#00545a"/><path d="M${x} ${t}L${x - w} ${b}L${x - w * .35} ${b - h * .05}Z" fill="#d9f5f6"/>`; } return s; };
  // Ёлочные шары на тонких нитях
  const ball = (x, y, r, g) => `<path d="M${x} 0V${y - r - 6}" stroke="#fff" stroke-opacity=".45"/><rect x="${x - r * .2}" y="${y - r - r * .22}" width="${r * .4}" height="${r * .3}" rx="2" fill="#ffdf9a"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/><ellipse cx="${x - r * .36}" cy="${y - r * .42}" rx="${r * .2}" ry="${r * .13}" fill="#fff" opacity=".75" transform="rotate(-40 ${x - r * .36} ${y - r * .42})"/>`;
  const rg = (id, a, b, c) => `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
  let trees = ''; for (let i = 0; i < (wide ? 26 : 12); i++) { const x = (i + rnd() * .8) * W / (wide ? 25 : 11); trees += tree(x, H * .9 + rnd() * 16, 55 + rnd() * 60); }
  const stars = Array.from({ length: 60 }, () => `<circle cx="${(rnd() * W).toFixed()}" cy="${(rnd() * H * .45).toFixed()}" r="${(.6 + rnd()).toFixed(1)}" fill="#fff" opacity="${(.25 + rnd() * .5).toFixed(2)}"/>`).join('');
  const balls = wide ? ball(806, 118, 27, 'c') + ball(884, 196, 38, 'w') + ball(964, 92, 21, 'g') + ball(1040, 158, 30, 'c') : ball(496, 70, 24, 'w') + ball(566, 146, 36, 'c') + ball(640, 84, 20, 'g');
  document.body.insertAdjacentHTML('afterbegin',
    `<svg id="sky" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMax slice" aria-hidden="true"><defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#00343a"/><stop offset=".45" stop-color="#007a80"/><stop offset=".8" stop-color="#00c1c6"/><stop offset="1" stop-color="#a5eaec"/></linearGradient>${rg('c', '#7df0f2', '#00c1c6', '#006a70')}${rg('w', '#fff', '#d3f3f4', '#6fbcc0')}${rg('g', '#fff6df', '#ffdf9a', '#b98a35')}</defs>` +
    `<rect width="${W}" height="${H}" fill="url(#s)"/>${stars}${ridge(H * .86, H * .36, wide ? 5 : 2, '#0b979d', '#2fb0b5')}${ridge(H * .95, H * .24, wide ? 7 : 3, '#5cc9cd', '#d9f7f8')}${trees}<path d="M0 ${H * .9}Q${W * .25} ${H * .87} ${W * .55} ${H * .9}T${W} ${H * .885}V${H}H0Z" fill="#effbfb"/>${balls}</svg>` +
    `<div id="snow" aria-hidden="true">${Array.from({ length: wide ? 40 : 18 }, (_, i) => { const z = 2 + (i * 7) % 5; return `<i style="left:${(i * 61.8) % 100}%;width:${z}px;height:${z}px;opacity:${.35 + z * .08};animation-duration:${12 + (i * 5) % 12}s;animation-delay:${-(i * 3.7) % 24}s"></i>`; }).join('')}</div>`);
}
// Логотип загружает ведущий на пульте; до этого показываем название текстом
function showLogo(box, v) {
  if (box.dataset.v === String(v)) return;
  box.dataset.v = v;
  if (!v) { box.textContent = 'Green SM'; return; }
  const i = new Image(); i.alt = 'Green SM'; i.src = '/logo?' + v; box.replaceChildren(i);
}
