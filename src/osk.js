/* AXIS OS — On-Screen Keyboard (osk.js) */
window.AxisOSK = (() => {
  const ROWS = [
    ['1','2','3','4','5','6','7','8','9','0'],
    ['q','w','e','r','t','y','u','i','o','p'],
    ['a','s','d','f','g','h','j','k','l'],
    ['z','x','c','v','b','n','m','.','!','?'],
  ];

  let text = '';
  let focusRow = 1, focusCol = 0;
  let caps = false;
  let onDone = null;
  let active = false;

  const overlay  = document.getElementById('oskOverlay');
  const preview  = document.getElementById('oskPreview');
  const keysEl   = document.getElementById('oskKeys');
  const spaceBtn = document.getElementById('oskSpace');
  const bspBtn   = document.getElementById('oskBackspace');
  const doneBtn  = document.getElementById('oskDone');

  function renderKeys() {
    keysEl.innerHTML = '';
    ROWS.forEach((row, ri) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'osk-row';
      row.forEach((k, ci) => {
        const btn = document.createElement('button');
        btn.className = 'osk-key';
        btn.textContent = caps ? k.toUpperCase() : k;
        btn.dataset.row = ri; btn.dataset.col = ci;
        if (ri === focusRow && ci === focusCol) btn.classList.add('focused');
        btn.addEventListener('click', () => typeChar(caps ? k.toUpperCase() : k));
        rowEl.appendChild(btn);
      });
      keysEl.appendChild(rowEl);
    });
    preview.textContent = text || ' ';
  }

  function typeChar(c) { text += c; renderKeys(); }

  function open(currentText, callback) {
    text = currentText || '';
    onDone = callback;
    focusRow = 1; focusCol = 0;
    active = true;
    overlay.classList.add('visible');
    renderKeys();
  }

  function close() {
    active = false;
    overlay.classList.remove('visible');
  }

  function confirm() {
    close();
    if (onDone) onDone(text);
  }

  // Bottom action buttons
  spaceBtn.addEventListener('click', () => { text += ' '; renderKeys(); });
  bspBtn.addEventListener('click',   () => { text = text.slice(0,-1); renderKeys(); });
  doneBtn.addEventListener('click',  () => confirm());

  // Controller navigation within OSK
  // This hooks into the controller events after controller.js loads
  window.addEventListener('osk-nav', (e) => {
    if (!active) return;
    const { dir } = e.detail;
    const row = ROWS[focusRow];
    if (dir === 'right') focusCol = Math.min(focusCol+1, ROWS[focusRow].length-1);
    if (dir === 'left')  focusCol = Math.max(focusCol-1, 0);
    if (dir === 'down') {
      if (focusRow < ROWS.length-1) { focusRow++; focusCol = Math.min(focusCol, ROWS[focusRow].length-1); }
    }
    if (dir === 'up') {
      if (focusRow > 0) { focusRow--; focusCol = Math.min(focusCol, ROWS[focusRow].length-1); }
    }
    renderKeys();
  });

  window.addEventListener('osk-select', () => {
    if (!active) return;
    const k = ROWS[focusRow][focusCol];
    typeChar(caps ? k.toUpperCase() : k);
  });

  window.addEventListener('osk-back', () => {
    if (!active) return;
    text = text.slice(0,-1); renderKeys();
  });

  window.addEventListener('osk-done', () => { if (active) confirm(); });

  return { open, close, isActive: () => active };
})();
