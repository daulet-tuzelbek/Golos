// Гирлянда, ели и снег: общие для экрана зала и телефона
{
  const W = innerWidth, step = 46, cols = ['#ffc53d', '#ff5a5f', '#9fdcff', '#fff'];
  let line = 'M0 10', bulbs = '';
  for (let x = 0, k = 0; x < W; x += step * 4) {
    line += `q${step * 2} 46 ${step * 4} 0`;
    for (let j = 0; j < 4; j++, k++) { const u = (j + .5) / 4; bulbs += `<circle cx="${x + u * step * 4}" cy="${10 + 92 * u * (1 - u) + 7}" r="7" fill="${cols[k % 4]}" style="animation-delay:${-(k % 5) * .7}s"/>`; }
  }
  const tree = (x, y, h, c, l) => { let s = ''; for (let i = 0; i < 4; i++) { const t = y - h + i * h * .2, w = h * (.13 + i * .075), b = t + h * .38; s += `<path d="M${x} ${t}L${x + w} ${b}Q${x} ${b + h * .07} ${x - w} ${b}Z" fill="${c}"/><path d="M${x} ${t}L${x - w} ${b}Q${x - w * .4} ${b - h * .02} ${x - w * .25} ${b - h * .09}Z" fill="${l}"/>`; } return s; };
  const far = [40, 170, 300, 470, 610, 780, 930, 1090, 1240, 1400, 1540].map((x, i) => tree(x, 340, 150 + (i * 53) % 90, '#0f5a51', '#1a6d62')).join('');
  const near = [-5, 1600].map((x) => tree(x, 420, 330, '#073b36', '#0f5a51')).join('');
  document.body.insertAdjacentHTML('afterbegin',
    `<svg id="hills" viewBox="0 0 1600 440" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${far}<path d="M0 330Q400 270 800 325T1600 300V440H0Z" fill="#cfe9ee"/>${near}<path d="M0 385Q500 330 960 380T1600 365V440H0Z" fill="#fff"/></svg>` +
    `<svg id="garland" aria-hidden="true"><path d="${line}" fill="none" stroke="#06332f" stroke-width="3"/>${bulbs}</svg>` +
    `<div id="snow" aria-hidden="true">${Array.from({ length: W > 700 ? 36 : 16 }, (_, i) => { const z = 4 + (i * 7) % 7; return `<i style="left:${(i * 61.8) % 100}%;width:${z}px;height:${z}px;animation-duration:${9 + (i * 5) % 9}s;animation-delay:${-(i * 3.7) % 18}s"></i>`; }).join('')}</div>`);
}
// Логотип загружает ведущий на пульте; до этого показываем название текстом
function showLogo(box, v) {
  if (box.dataset.v === String(v)) return;
  box.dataset.v = v;
  if (!v) { box.textContent = 'Green SM'; return; }
  const i = new Image(); i.alt = 'Green SM'; i.src = '/logo?' + v; box.replaceChildren(i);
}
