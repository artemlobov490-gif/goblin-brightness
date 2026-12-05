const { Plugin, setIcon } = require('obsidian');

module.exports = class GoblinBrightnessPlugin extends Plugin {
  async onload() {
    const saved = localStorage.getItem('goblin-brightness-val') || '25';

    const statusBarItem = this.addStatusBarItem();
    statusBarItem.addClass('goblin-status-item');
    statusBarItem.style.order = '-10';

    const progressBar = document.createElement('div');
    progressBar.className = 'goblin-read-progress';
    document.body.appendChild(progressBar);
    this.progressBar = progressBar;

    const wrap = document.createElement('div');
    wrap.className = 'goblin-bright-wrap';

    const pop = document.createElement('div');
    pop.className = 'goblin-bright-popover';

    const valLabel = document.createElement('div');
    valLabel.className = 'goblin-bright-val';
    valLabel.textContent = saved + '%';

    const sliderBox = document.createElement('div');
    sliderBox.className = 'goblin-bright-slider-box';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = saved;
    slider.className = 'goblin-bright-slider';

    const colorVars = [
      '--background-primary', '--background-primary-alt',
      '--background-secondary', '--background-secondary-alt',
      '--background-modifier-hover', '--background-modifier-border',
      '--text-normal', '--text-muted'
    ];

    const clearBrightness = () => {
      colorVars.forEach((v) => document.body.style.removeProperty(v));
    };

    const applyBrightness = (val) => {
      const v = Number(val);
      const lerp = (a, b, t) => Math.round(a + (b - a) * t);
      const calc = (c0, c20, c100) => {
        if (v <= 20) {
          const t = v / 20;
          return `rgb(${lerp(c0[0], c20[0], t)}, ${lerp(c0[1], c20[1], t)}, ${lerp(c0[2], c20[2], t)})`;
        }
        const t = (v - 20) / 80;
        return `rgb(${lerp(c20[0], c100[0], t)}, ${lerp(c20[1], c100[1], t)}, ${lerp(c20[2], c100[2], t)})`;
      };

      const root = document.body;
      root.style.setProperty('--background-primary', calc([1, 2, 2], [7, 10, 9], [35, 48, 42]));
      root.style.setProperty('--background-primary-alt', calc([0, 1, 1], [5, 8, 7], [29, 40, 35]));
      root.style.setProperty('--background-secondary', calc([0, 1, 1], [5, 8, 7], [27, 38, 33]));
      root.style.setProperty('--background-secondary-alt', calc([0, 0, 0], [4, 6, 5], [22, 31, 27]));
      root.style.setProperty('--background-modifier-hover', calc([5, 8, 7], [12, 17, 15], [44, 60, 53]));
      root.style.setProperty('--background-modifier-border', calc([6, 9, 8], [14, 20, 17], [49, 66, 58]));
      root.style.setProperty('--text-normal', calc([135, 148, 141], [165, 178, 171], [222, 232, 226]));
      root.style.setProperty('--text-muted', calc([70, 82, 76], [92, 108, 100], [154, 173, 163]));
    };

    const setLevel = (rawVal) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(rawVal))));
      slider.value = String(clamped);
      valLabel.textContent = clamped + '%';
      btn.setAttribute('aria-label', `Яркость: ${clamped}% (колёсико или 2x клик = 25%)`);
      applyBrightness(clamped);
      localStorage.setItem('goblin-brightness-val', String(clamped));
    };

    const syncThemeState = () => {
      const isGoblin = this.app.vault.getConfig('cssTheme') === 'Lively Goblin';
      statusBarItem.style.display = isGoblin ? 'flex' : 'none';
      progressBar.style.display = isGoblin ? 'block' : 'none';
      if (isGoblin) {
        setLevel(slider.value);
      } else {
        wrap.classList.remove('is-open');
        clearBrightness();
      }
    };

    this.addCommand({
      id: 'goblin-brightness-up',
      name: 'Lively Goblin: Ярче (+10%)',
      callback: () => {
        if (this.app.vault.getConfig('cssTheme') === 'Lively Goblin') setLevel(Number(slider.value) + 10);
      }
    });

    this.addCommand({
      id: 'goblin-brightness-down',
      name: 'Lively Goblin: Темнее (-10%)',
      callback: () => {
        if (this.app.vault.getConfig('cssTheme') === 'Lively Goblin') setLevel(Number(slider.value) - 10);
      }
    });

    slider.addEventListener('input', (e) => setLevel(e.target.value));
    slider.addEventListener('click', (e) => e.stopPropagation());
    pop.addEventListener('click', (e) => e.stopPropagation());

    sliderBox.appendChild(slider);
    pop.appendChild(valLabel);
    pop.appendChild(sliderBox);

    const btn = document.createElement('div');
    btn.className = 'goblin-bright-btn';
    setIcon(btn, 'sun');

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      wrap.classList.toggle('is-open');
    });

    btn.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setLevel(25);
    });

    let wheelTimer = null;
    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 4 : -4;
      setLevel(Number(slider.value) + step);
      wrap.classList.add('is-open');
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => wrap.classList.remove('is-open'), 1200);
    }, { passive: false });

    this.onScroll = (e) => {
      const target = e.target;
      if (target && (target.classList?.contains('cm-scroller') || target.classList?.contains('markdown-preview-view'))) {
        const max = target.scrollHeight - target.clientHeight;
        const pct = max > 0 ? Math.min(100, Math.max(0, (target.scrollTop / max) * 100)) : 0;
        progressBar.style.width = pct + '%';
      }
    };
    document.addEventListener('scroll', this.onScroll, true);

    this.onDocClick = (e) => {
      if (!wrap.contains(e.target)) wrap.classList.remove('is-open');
    };
    document.addEventListener('click', this.onDocClick);

    wrap.appendChild(pop);
    wrap.appendChild(btn);
    statusBarItem.appendChild(wrap);

    syncThemeState();
    this.registerEvent(this.app.workspace.on('css-change', syncThemeState));
    this.clearBrightness = clearBrightness;
  }

  onunload() {
    document.removeEventListener('click', this.onDocClick);
    document.removeEventListener('scroll', this.onScroll, true);
    if (this.progressBar) this.progressBar.remove();
    if (this.clearBrightness) this.clearBrightness();
  }
};
