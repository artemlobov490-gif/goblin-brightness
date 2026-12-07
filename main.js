const { Plugin, Modal, setIcon, Notice, Platform } = require('obsidian');

class GoblinRenameModal extends Modal {
  constructor(app, file) {
    super(app);
    this.file = file;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();

    const title = contentEl.createEl('h3', { text: 'Назовите рисунок' });
    title.style.marginTop = '0';
    title.style.marginBottom = '12px';

    const input = contentEl.createEl('input', { type: 'text' });
    input.placeholder = 'Введите название с нуля...';
    Object.assign(input.style, {
      width: '100%', padding: '9px 12px', borderRadius: '6px',
      border: '1px solid #5e9c7c', background: 'rgba(18, 26, 22, 0.95)',
      color: '#e4efe8', fontSize: '15px', outline: 'none', marginBottom: '14px'
    });

    const btnRow = contentEl.createDiv();
    Object.assign(btnRow.style, { display: 'flex', justifyContent: 'flex-end', gap: '8px' });

    const cancelBtn = btnRow.createEl('button', { text: 'Отмена' });
    cancelBtn.onclick = () => this.close();

    const saveBtn = btnRow.createEl('button', { text: 'Сохранить', cls: 'mod-cta' });
    const doSave = async () => {
      const val = input.value.trim().replace(/[\\/:*?"<>|]/g, '');
      if (!val) { this.close(); return; }
      const folder = this.file.parent ? this.file.parent.path : '';
      const ext = this.file.name.endsWith('.excalidraw.md') ? '.excalidraw.md' : '.md';
      const newPath = (folder && folder !== '/' ? folder + '/' : '') + val + ext;
      try {
        await this.app.fileManager.renameFile(this.file, newPath);
        await this.app.fileManager.processFrontMatter(this.file, (fm) => { fm.title = val; });
      } catch (e) {}
      this.close();
    };

    saveBtn.onclick = doSave;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); doSave(); }
    });
    setTimeout(() => input.focus(), 60);
  }

  onClose() { this.contentEl.empty(); }
}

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

    // Перехват только при физическом нажатии создания рисунка (игнорирует Fit Sync)
    window._goblinWantRenameUntil = 0;
    const origExec = this.app.commands.executeCommandById.bind(this.app.commands);
    this.app.commands.executeCommandById = (id, ...args) => {
      if (id && id.toLowerCase().includes("excalidraw") && id.toLowerCase().includes("create")) {
        window._goblinWantRenameUntil = Date.now() + 4000;
      }
      return origExec(id, ...args);
    };
    this.registerDomEvent(document, "click", (e) => {
      const el = e.target.closest("[aria-label*='Excalidraw'], [aria-label*='чертеж'], [aria-label*='рисунок'], .excalidraw-ribbon");
      if (el) window._goblinWantRenameUntil = Date.now() + 4000;
    }, true);

    this.registerEvent(this.app.vault.on("create", (f) => {
      if (!f || !f.path) return;
      if (Date.now() > window._goblinWantRenameUntil) return;
      const isExc = f.path.startsWith("в рисовке/") || f.name.endsWith(".excalidraw.md");
      if (isExc && f.name.startsWith("Drawing")) {
        window._goblinWantRenameUntil = 0;
        setTimeout(() => new GoblinRenameModal(this.app, f).open(), 350);
      }
    }));

    if (!Platform.isDesktopApp) {
      const pullPill = document.createElement('div');
      pullPill.textContent = '↻ Fit Sync';
      Object.assign(pullPill.style, {
        position: 'fixed', top: '14px', left: '50%',
        transform: 'translate(-50%, -60px)', opacity: '0',
        padding: '6px 14px', borderRadius: '99px',
        background: 'rgba(18, 26, 22, 0.95)', border: '1px solid #5e9c7c',
        color: '#a8d1bc', fontSize: '12px', zIndex: '10001',
        transition: 'transform 0.18s ease, opacity 0.18s ease', pointerEvents: 'none'
      });
      document.body.appendChild(pullPill);
      this.pullPill = pullPill;

      let startY = 0, startX = 0, canPull = false, readyToSync = false;
      this.onTouchStart = (e) => {
        if (e.touches.length !== 1) return;
        const scroller = e.target.closest('.cm-scroller, .markdown-preview-view');
        if (!scroller || scroller.scrollTop > 5) { canPull = false; return; }
        canPull = true; readyToSync = false;
        startY = e.touches[0].clientY; startX = e.touches[0].clientX;
      };
      this.onTouchMove = (e) => {
        if (!canPull || e.touches.length !== 1) return;
        const dy = e.touches[0].clientY - startY;
        const dx = Math.abs(e.touches[0].clientX - startX);
        if (dy > 35 && dx < 60) {
          const shift = Math.min(20, (dy - 35) * 0.35);
          pullPill.style.transform = `translate(-50%, ${shift}px)`;
          pullPill.style.opacity = dy > 95 ? '1' : '0.55';
          readyToSync = dy > 95;
        } else {
          pullPill.style.transform = 'translate(-50%, -60px)';
          pullPill.style.opacity = '0'; readyToSync = false;
        }
      };

      this.onTouchEnd = () => {
        if (canPull && readyToSync) {
          const fitCmd = Object.keys(this.app.commands.commands).find(
            (id) => id.toLowerCase().includes('fit') && id.toLowerCase().includes('sync')
          );
          if (fitCmd) this.app.commands.executeCommandById(fitCmd);
          else new Notice('Команда Fit: Sync не найдена');
        }
        canPull = false; readyToSync = false;
        pullPill.style.transform = 'translate(-50%, -60px)';
        pullPill.style.opacity = '0';
      };

      document.addEventListener('touchstart', this.onTouchStart, { passive: true });
      document.addEventListener('touchmove', this.onTouchMove, { passive: true });
      document.addEventListener('touchend', this.onTouchEnd, { passive: true });
    }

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
    slider.type = 'range'; slider.min = '0'; slider.max = '100';
    slider.value = saved; slider.className = 'goblin-bright-slider';

    const colorVars = [
      '--background-primary', '--background-primary-alt',
      '--background-secondary', '--background-secondary-alt',
      '--background-modifier-hover', '--background-modifier-border',
      '--text-normal', '--text-muted'
    ];

    const clearBrightness = () => colorVars.forEach((v) => document.body.style.removeProperty(v));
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
      applyBrightness(clamped);
      localStorage.setItem('goblin-brightness-val', String(clamped));
    };

    const syncThemeState = () => {
      const isGoblin = this.app.vault.getConfig('cssTheme') === 'Lively Goblin';
      statusBarItem.style.display = isGoblin ? 'flex' : 'none';
      progressBar.style.display = isGoblin ? 'block' : 'none';
      if (isGoblin) setLevel(slider.value);
      else { wrap.classList.remove('is-open'); clearBrightness(); }
    };

    slider.addEventListener('input', (e) => setLevel(e.target.value));
    slider.addEventListener('click', (e) => e.stopPropagation());
    pop.addEventListener('click', (e) => e.stopPropagation());
    sliderBox.appendChild(slider); pop.appendChild(valLabel); pop.appendChild(sliderBox);

    const btn = document.createElement('div');
    btn.className = 'goblin-bright-btn'; setIcon(btn, 'sun');
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); wrap.classList.toggle('is-open'); });
    btn.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); setLevel(25); });

    let wheelTimer = null;
    wrap.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopPropagation();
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
        progressBar.style.width = (max > 0 ? Math.min(100, Math.max(0, (target.scrollTop / max) * 100)) : 0) + '%';
      }
    };
    document.addEventListener('scroll', this.onScroll, true);

    this.onDocClick = (e) => { if (!wrap.contains(e.target)) wrap.classList.remove('is-open'); };
    document.addEventListener('click', this.onDocClick);

    wrap.appendChild(pop); wrap.appendChild(btn); statusBarItem.appendChild(wrap);
    syncThemeState();
    this.registerEvent(this.app.workspace.on("layout-change", () => {
      this.app.workspace.getLeavesOfType("fit-view").forEach((l) => l.detach());
      this.app.workspace.getLeavesOfType("fit").forEach((l) => l.detach());
    }));

    this.registerEvent(this.app.workspace.on('css-change', syncThemeState));

    if (!Platform.isDesktopApp) {
      let gStart = 0, gMax = 0, gMoved = false, gPts = [];
      this.onExcTouchStart = (e) => {
        if (!e.target?.closest?.('.excalidraw')) return;
        if (e.touches.length >= 2) {
          if (gMax === 0) {
            gStart = Date.now();
            gMoved = false;
            gPts = Array.from(e.touches).map(t => ({x: t.clientX, y: t.clientY}));
          }
          gMax = Math.max(gMax, e.touches.length);
        }
      };
      this.onExcTouchMove = (e) => {
        if (gMax < 2 || gMoved) return;
        for (let i = 0; i < Math.min(e.touches.length, gPts.length); i++) {
          if (Math.hypot(e.touches[i].clientX - gPts[i].x, e.touches[i].clientY - gPts[i].y) > 16) gMoved = true;
        }
      };
      this.onExcTouchEnd = (e) => {
        if (e.touches.length === 0 && gMax >= 2) {
          const dt = Date.now() - gStart;
          const cnt = gMax;
          gMax = 0;
          if (!gMoved && dt < 380) {
            const leaf = this.app.workspace.activeLeaf?.view?.containerEl || document;
            const act = cnt === 2 ? 'Undo' : (cnt === 3 ? 'Redo' : '');
            if (act) {
              const btn = leaf.querySelector(`.excalidraw button[aria-label*="${act}" i]`);
              if (btn && !btn.disabled) btn.click();
            }
          }
        }
      };
      document.addEventListener('touchstart', this.onExcTouchStart, {passive: true});
      document.addEventListener('touchmove', this.onExcTouchMove, {passive: true});
      document.addEventListener('touchend', this.onExcTouchEnd, {passive: true});
    }

    this.clearBrightness = clearBrightness;
  }

  onunload() {
    document.removeEventListener('click', this.onDocClick);
    document.removeEventListener('scroll', this.onScroll, true);
    if (this.onTouchStart) document.removeEventListener('touchstart', this.onTouchStart);
    if (this.onTouchMove) document.removeEventListener('touchmove', this.onTouchMove);
    if (this.onTouchEnd) document.removeEventListener('touchend', this.onTouchEnd);
    if (this.progressBar) this.progressBar.remove();
    if (this.pullPill) this.pullPill.remove();
    if (this.onExcTouchStart) document.removeEventListener('touchstart', this.onExcTouchStart);
    if (this.onExcTouchMove) document.removeEventListener('touchmove', this.onExcTouchMove);
    if (this.onExcTouchEnd) document.removeEventListener('touchend', this.onExcTouchEnd);
    if (this.clearBrightness) this.clearBrightness();
  }
};

app.workspace.onLayoutReady(async () => { try { const p = app.vault.configDir + "/plugins/obsidian-excalidraw-plugin/data.json"; if (await app.vault.adapter.exists(p)) { const raw = await app.vault.adapter.read(p); if (raw.includes("\"Excalidraw\"")) { await app.vault.adapter.write(p, raw.replace(/"Excalidraw"/g, "\"в рисовке\"")); } } } catch (e) {} });
