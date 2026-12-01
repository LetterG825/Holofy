/**
 * 3D Stage Pointer, Wheel Zoom (50%–200%), and Keyboard Controls.
 */
import * as THREE from 'three';

export function bindStageInteractions(engine) {
  const el = engine.stageEl;

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    engine.dragging = true;
    engine.auto = false;
    engine.lastPointer = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
    el.focus({ preventScroll: true });
    engine._emitState();
  });

  el.addEventListener('pointermove', (e) => {
    if (!engine.dragging) return;
    const dx = e.clientX - engine.lastPointer.x;
    const dy = e.clientY - engine.lastPointer.y;
    engine.targetY += dx * 0.008;
    engine.targetX = THREE.MathUtils.clamp(engine.targetX + dy * 0.0055, -0.52, 0.52);
    engine.lastPointer = { x: e.clientX, y: e.clientY };
    engine._emitState();
  });

  const endDrag = () => {
    engine.dragging = false;
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('lostpointercapture', endDrag);

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      engine.setZoom(engine.targetZoom - e.deltaY * 0.0012);
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const active = document.activeElement;
    const tag = active?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active?.isContentEditable) return;

    const k = e.key.toLowerCase();
    // Let Space/Arrows work normally when a button or custom select combobox is focused
    if (
      (k === ' ' || k === 'arrowup' || k === 'arrowdown') &&
      (tag === 'BUTTON' || active?.getAttribute?.('role') === 'combobox')
    ) {
      return;
    }

    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'r', ' ', '=', '+', '-'].includes(k)) {
      e.preventDefault();
    } else {
      return;
    }
    if (k === 'arrowleft') {
      engine.auto = false;
      engine.targetY -= 0.12;
    } else if (k === 'arrowright') {
      engine.auto = false;
      engine.targetY += 0.12;
    } else if (k === 'arrowup') {
      engine.auto = false;
      engine.targetX = THREE.MathUtils.clamp(engine.targetX - 0.06, -0.52, 0.52);
    } else if (k === 'arrowdown') {
      engine.auto = false;
      engine.targetX = THREE.MathUtils.clamp(engine.targetX + 0.06, -0.52, 0.52);
    } else if (k === '=' || k === '+') {
      engine.setZoom(engine.targetZoom + 0.15);
    } else if (k === '-') {
      engine.setZoom(engine.targetZoom - 0.15);
    } else if (k === 'r') {
      engine.resetView();
    } else if (k === ' ') {
      engine.setAuto(!engine.auto);
    }
    engine._emitState();
  });
}
