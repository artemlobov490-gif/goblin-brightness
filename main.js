const { Plugin, Modal, setIcon, Notice, Platform } = require('obsidian');

function parsePageRange(str, total) {
  if (!str || !str.trim()) return Array.from({ length: total }, (_, i) => i + 1);
  const res = new Set();
  for (const part of str.split(',')) {
    const p = part.trim();
    if (p.includes('-')) {
      const [a, b] = p.split('-').map(Number);
      if (a && b) for (let i = Math.max(1, a); i <= Math.min(total, b); i++) res.add(i);
    } else {
      const n = Number(p);
      if (n >= 1 && n <= total) res.add(n);
    }
  }
  return res.size ? Array.from(res).sort((a, b) => a - b) : Array.from({ length: total }, (_, i) => i + 1);
}

class GoblinPdfModal extends Modal {
  constructor(app, file, view) {
    super(app);
    this.file = file;
    this.view = view;
    this.mode = 'webp';
    this.quality = 'light';
    this.delPdf = true;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.style.padding = '6px 4px';

    const hdr = contentEl.createDiv();
    Object.assign(hdr.style, { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' });
    hdr.createEl('span', { text: '📄' }).style.fontSize = '20px';
    const titleBox = hdr.createDiv();
    const h3 = titleBox.createEl('h3', { text: 'Импорт PDF-документа' });
    Object.assign(h3.style, { margin: '0', fontSize: '16px', color: 'var(--text-normal)' });
    const sub = titleBox.createDiv({ text: `${this.file.name} (${(this.file.size / 1024 / 1024).toFixed(2)} МБ)` });
    Object.assign(sub.style, { fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' });

    const lblMode = contentEl.createDiv({ text: 'Как вставить в заметку:' });
    Object.assign(lblMode.style, { fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' });

    const cards = contentEl.createDiv();
    Object.assign(cards.style, { display: 'grid', gridTemplateColumns: '1fr', gap: '6px', marginBottom: '12px' });

    const modes = [
      { id: 'webp', icon: '🖼️', title: 'Картинками (WebP)', desc: 'Развернёт страницы как фото (идеально для планшета)' },
      { id: 'text', icon: '📝', title: 'Извлечь текст', desc: 'Вставит чистый текст со страниц прямо в заметку' },
      { id: 'file', icon: '📎', title: 'Обычный файл', desc: 'Сохранит как стандартное вложение [[файл.pdf]]' }
    ];

    const cardEls = {};
    const updateCards = () => {
      Object.entries(cardEls).forEach(([id, el]) => {
        const active = this.mode === id;
        el.style.border = active ? '1.5px solid var(--interactive-accent)' : '1px solid var(--background-modifier-border)';
        el.style.background = active ? 'var(--background-secondary-alt)' : 'var(--background-secondary)';
      });
      qWrap.style.display = this.mode === 'webp' ? 'block' : 'none';
      delWrap.style.display = this.mode === 'file' ? 'none' : 'flex';
    };

    modes.forEach(m => {
      const c = cards.createDiv();
      Object.assign(c.style, { padding: '8px 10px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' });
      c.createEl('span', { text: m.icon }).style.fontSize = '18px';
      const inf = c.createDiv();
      inf.createDiv({ text: m.title }).style.cssText = 'font-weight:600;font-size:13px;';
      inf.createDiv({ text: m.desc }).style.cssText = 'font-size:11px;color:var(--text-muted);';
      c.onclick = () => { this.mode = m.id; updateCards(); };
      cardEls[m.id] = c;
    });
    const row = contentEl.createDiv();
    Object.assign(row.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' });

    const pWrap = row.createDiv();
    pWrap.createDiv({ text: 'Страницы (пусто = все):' }).style.cssText = 'font-size:11.5px;color:var(--text-muted);margin-bottom:4px;';
    const pageInp = pWrap.createEl('input', { type: 'text', placeholder: 'Напр: 1-3, 5' });
    pageInp.style.cssText = 'width:100%;padding:6px 8px;border-radius:6px;font-size:12.5px;';

    const qWrap = row.createDiv();
    qWrap.createDiv({ text: 'Качество для экрана:' }).style.cssText = 'font-size:11.5px;color:var(--text-muted);margin-bottom:4px;';
    const qSel = qWrap.createEl('select');
    qSel.style.cssText = 'width:100%;padding:6px 8px;border-radius:6px;font-size:12.5px;height:30px;';
    qSel.createEl('option', { value: 'light', text: '⚡ Лёгкое (Amazon Fire)' });
    qSel.createEl('option', { value: 'hq', text: '🔍 Чёткое (формулы)' });
    qSel.onchange = () => { this.quality = qSel.value; };

    const delWrap = contentEl.createDiv();
    delWrap.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:12px;cursor:pointer;';
    const delChk = delWrap.createEl('input', { type: 'checkbox' });
    delChk.checked = true;
    delChk.onchange = () => { this.delPdf = delChk.checked; };
    const delTxt = delWrap.createSpan({ text: 'Не сохранять тяжёлый исходный PDF' });
    delTxt.style.fontSize = '12px';
    delTxt.onclick = () => { delChk.checked = !delChk.checked; this.delPdf = delChk.checked; };

    const statusEl = contentEl.createDiv();
    statusEl.style.cssText = 'font-size:12px;color:var(--interactive-accent);margin-bottom:8px;display:none;';

    const btns = contentEl.createDiv();
    btns.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;';
    const cancelBtn = btns.createEl('button', { text: 'Отмена' });
    cancelBtn.onclick = () => this.close();

    const runBtn = btns.createEl('button', { text: 'Вставить в заметку' });
    runBtn.classList.add('mod-cta');
    runBtn.onclick = async () => {
      runBtn.disabled = true; cancelBtn.disabled = true;
      statusEl.style.display = 'block'; statusEl.textContent = '⏳ Читаю PDF...';
      try { await this.processPdf(pageInp.value, statusEl); this.close(); }
      catch (err) { new Notice('Ошибка PDF: ' + err.message); runBtn.disabled = false; cancelBtn.disabled = false; }
    };
    updateCards();
  }
  async processPdf(rangeStr, statusEl) {
    const folder = 'Вложения';
    if (!await this.app.vault.adapter.exists(folder)) await this.app.vault.createFolder(folder);
    const baseName = this.file.name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_');
    const stamp = Date.now().toString().slice(-5);
    const buf = await this.file.arrayBuffer();

    if (this.mode === 'file' || !this.delPdf) {
      await this.app.vault.createBinary(`${folder}/${baseName}_${stamp}.pdf`, buf);
      if (this.mode === 'file') {
        this.insertAtCursor(`![[${baseName}_${stamp}.pdf]]\n`);
        new Notice('PDF сохранён как вложение');
        return;
      }
    }

    const pdfjs = await require('obsidian').loadPdfJs();
    const doc = await pdfjs.getDocument({ data: buf }).promise;
    const pages = parsePageRange(rangeStr, doc.numPages);

    if (this.mode === 'text') {
      const out = [];
      for (let i = 0; i < pages.length; i++) {
        statusEl.textContent = `📝 Текст: стр. ${pages[i]} (${i + 1}/${pages.length})...`;
        const page = await doc.getPage(pages[i]);
        const tc = await page.getTextContent();
        const txt = tc.items.map(it => it.str).join(' ').replace(/\s+/g, ' ').trim();
        if (txt) out.push(`### Страница ${pages[i]}\n${txt}`);
      }
      this.insertAtCursor(out.join('\n\n') + '\n');
      new Notice(`Извлечён текст (${pages.length} стр.)`);
      return;
    }

    const scale = this.quality === 'hq' ? 3.0 : 1.5;
    const qVal = this.quality === 'hq' ? 0.95 : 0.78;
    const links = [];

    for (let i = 0; i < pages.length; i++) {
      const pNum = pages[i];
      statusEl.textContent = `🖼️ Фото WebP: стр. ${pNum} (${i + 1}/${pages.length})...`;
      const page = await doc.getPage(pNum);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const blob = await new Promise(res => canvas.toBlob(res, 'image/webp', qVal));
      const imgName = `${baseName}_${stamp}_p${pNum}.webp`;
      await this.app.vault.createBinary(`${folder}/${imgName}`, await blob.arrayBuffer());
      links.push(`![[${imgName}]]`);
      canvas.width = 0; canvas.height = 0;
    }
    this.insertAtCursor('\n' + links.join('\n') + '\n');
    new Notice(`Готово: вставлено ${links.length} фото (WebP)`);
  }

  insertAtCursor(text) {
    if (this.view?.editor) this.view.editor.replaceSelection(text);
    else if (this.view?.file) this.app.vault.append(this.view.file, '\n' + text);
  }
}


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


    const openPdfPicker = () => {
      const view = this.app.workspace.getActiveViewOfType(require('obsidian').MarkdownView);
      if (!view) { new Notice('Сначала открой обычную заметку'); return; }
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.pdf,application/pdf';
      inp.onchange = () => { if (inp.files?.[0]) new GoblinPdfModal(this.app, inp.files[0], view).open(); };
      inp.click();
    };
    this.addCommand({ id: 'goblin-import-pdf', name: 'Импортировать PDF как фото/текст', callback: openPdfPicker });
    this.registerEvent(this.app.workspace.on('file-menu', (menu) => {
      menu.addItem(it => it.setTitle('📄 Импортировать PDF как фото/текст').setIcon('file-text').onClick(openPdfPicker));
    }));

    const extractPdf = (dt) => {
      if (!dt) return null;
      const f1 = Array.from(dt.files || []).find(f => f.type === 'application/pdf' || f.name?.toLowerCase().endsWith('.pdf'));
      if (f1) return f1;
      for (const it of Array.from(dt.items || [])) {
        if (it.kind === 'file') {
          const f2 = it.getAsFile();
          if (f2 && (f2.type === 'application/pdf' || f2.name?.toLowerCase().endsWith('.pdf'))) return f2;
        }
      }
      try {
        const uri = dt.getData?.('text/uri-list') || dt.getData?.('text/plain') || '';
        const line = uri.split(/\r?\n/).find(l => l.trim().toLowerCase().endsWith('.pdf') && l.trim().startsWith('file://'));
        if (line && window.require) {
          const fs = window.require('fs');
          const p = decodeURIComponent(line.trim().replace(/^file:\/\//, ''));
          if (fs.existsSync(p)) return new File([fs.readFileSync(p)], p.split('/').pop(), { type: 'application/pdf' });
        }
      } catch (err) {}
      return null;
    };

    const handlePdf = (dt, evt, view) => {
      const pdf = extractPdf(dt);
      const v = view || this.app.workspace.getActiveViewOfType(require('obsidian').MarkdownView);
      if (!pdf || !v) return;
      if (evt) { evt.preventDefault(); evt.stopPropagation(); evt.stopImmediatePropagation?.(); }
      new GoblinPdfModal(this.app, pdf, v).open();
    };
    this.registerEvent(this.app.workspace.on('editor-drop', (evt, editor, info) => handlePdf(evt.dataTransfer, evt, info)));
    this.registerEvent(this.app.workspace.on('editor-paste', (evt, editor, info) => handlePdf(evt.clipboardData, evt, info)));
    this.onPdfDrop = (e) => { if (!e.target?.closest?.('.excalidraw')) handlePdf(e.dataTransfer, e); };
    this.onPdfPaste = (e) => { if (!e.target?.closest?.('.excalidraw')) handlePdf(e.clipboardData, e); };
    window.addEventListener('drop', this.onPdfDrop, true);
    window.addEventListener('paste', this.onPdfPaste, true);

    this.onPinch = (e) => { if (e.ctrlKey && !e.target?.closest?.('.excalidraw, .graph-view')) e.preventDefault(); };
    window.addEventListener('wheel', this.onPinch, { passive: false, capture: true });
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
    if (this.onPdfDrop) window.removeEventListener('drop', this.onPdfDrop, true);
    if (this.onPdfPaste) window.removeEventListener('paste', this.onPdfPaste, true);
    if (this.onPinch) window.removeEventListener('wheel', this.onPinch, true);
    if (this.clearBrightness) this.clearBrightness();
  }
};

app.workspace.onLayoutReady(async () => { try { const p = app.vault.configDir + "/plugins/obsidian-excalidraw-plugin/data.json"; if (await app.vault.adapter.exists(p)) { const raw = await app.vault.adapter.read(p); if (raw.includes("\"Excalidraw\"")) { await app.vault.adapter.write(p, raw.replace(/"Excalidraw"/g, "\"в рисовке\"")); } } } catch (e) {} });
