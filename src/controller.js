/* ============================================
   AXIS OS — Controller Engine (controller.js)
   Xbox & DualSense — aggressive polling mode
   Fixes Bluetooth detection on macOS Tahoe
   ============================================ */
window.AxisController = (() => {
  const DEADZONE     = 0.18;
  const REPEAT_DELAY = 300;
  const REPEAT_RATE  = 130;

  // Standard gamepad button layout (Xbox / DualSense)
  const BTN = { A:0, B:1, X:2, Y:3, LB:4, RB:5, LT:6, RT:7, SELECT:8, START:9, LS:10, RS:11, UP:12, DOWN:13, LEFT:14, RIGHT:15 };

  let activeGamepadIndex = -1;
  let prevButtons = {};
  let rafId = null;
  let stickRepeat = { dir: null, timer: null, repeating: false };
  const listeners = {};

  function on(event, cb) { if (!listeners[event]) listeners[event] = []; listeners[event].push(cb); }
  function emit(event, data) { (listeners[event] || []).forEach(cb => cb(data)); }

  // ── Aggressive scan: check all slots every frame ──
  // macOS Bluetooth gamepads often appear without firing
  // the gamepadconnected event. We poll every slot ourselves.
  function scanForGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (pad && pad.connected) {
        if (activeGamepadIndex !== i) {
          activeGamepadIndex = i;
          prevButtons = {};
          console.log('[Axis] Controller found via scan:', pad.id);
          emit('connected', { id: pad.id });
        }
        return pad;
      }
    }
    // Nothing found — if we had one before, it's gone
    if (activeGamepadIndex !== -1) {
      activeGamepadIndex = -1;
      emit('disconnected', {});
    }
    return null;
  }

  // ── Main RAF loop ──────────────────────────
  function loop() {
    rafId = requestAnimationFrame(loop);
    const gamepad = scanForGamepad();
    if (!gamepad) return;
    handleButtons(gamepad);
    handleSticks(gamepad);
    handleTriggers(gamepad);
  }

  // ── Buttons ───────────────────────────────
  function handleButtons(gamepad) {
    gamepad.buttons.forEach((btn, i) => {
      const pressed = btn.pressed;
      if (pressed && !prevButtons[i]) onButtonDown(i);
      prevButtons[i] = pressed;
    });
  }

  function onButtonDown(i) {
    if (i === BTN.UP)    emit('nav', { dir: 'up' });
    if (i === BTN.DOWN)  emit('nav', { dir: 'down' });
    if (i === BTN.LEFT)  emit('nav', { dir: 'left' });
    if (i === BTN.RIGHT) emit('nav', { dir: 'right' });
    if (i === BTN.A)     emit('select', {});
    if (i === BTN.B)     emit('back', {});
    if (i === BTN.Y)     emit('y', {});
    if (i === BTN.LB)    emit('tab', { dir: -1 });
    if (i === BTN.RB)    emit('tab', { dir:  1 });
    if (i === BTN.START) emit('menu', {});
  }

  // ── Triggers (volume) ─────────────────────
  let ltWas = 0, rtWas = 0;
  function handleTriggers(gamepad) {
    const lt = gamepad.buttons[BTN.LT]?.value || 0;
    const rt = gamepad.buttons[BTN.RT]?.value || 0;
    if (rt > 0.5 && rtWas <= 0.5) emit('rt', {});
    if (lt > 0.5 && ltWas <= 0.5) emit('lt', {});
    ltWas = lt; rtWas = rt;
  }

  // ── Left stick with repeat ────────────────
  function handleSticks(gamepad) {
    const lx = applyDeadzone(gamepad.axes[0] || 0);
    const ly = applyDeadzone(gamepad.axes[1] || 0);

    let dir = null;
    if      (ly < -DEADZONE) dir = 'up';
    else if (ly >  DEADZONE) dir = 'down';
    else if (lx < -DEADZONE) dir = 'left';
    else if (lx >  DEADZONE) dir = 'right';

    if (dir !== stickRepeat.dir) {
      clearTimeout(stickRepeat.timer);
      stickRepeat.repeating = false;
      stickRepeat.dir = dir;
      if (dir) {
        emit('nav', { dir, stick: true });
        stickRepeat.timer = setTimeout(() => {
          stickRepeat.repeating = true;
          repeatStick();
        }, REPEAT_DELAY);
      }
    }
  }

  function repeatStick() {
    if (!stickRepeat.dir || !stickRepeat.repeating) return;
    emit('nav', { dir: stickRepeat.dir, stick: true, repeat: true });
    stickRepeat.timer = setTimeout(repeatStick, REPEAT_RATE);
  }

  function applyDeadzone(v) { return Math.abs(v) < DEADZONE ? 0 : v; }

  // ── Also listen to native events as backup ─
  window.addEventListener('gamepadconnected', e => {
    console.log('[Axis] gamepadconnected event fired:', e.gamepad.id);
  });
  window.addEventListener('gamepaddisconnected', e => {
    console.log('[Axis] gamepaddisconnected event fired');
  });

  // ── Start loop immediately ─────────────────
  // Don't wait for any event — just poll from frame 1
  loop();

  return { on, emit };
})();
