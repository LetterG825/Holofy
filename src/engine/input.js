/**
 * 3D Stage Pointer, Wheel Zoom (50%–200%), and Keyboard Controls.
 */
import * as THREE from 'three';

export function bindStageInteractions(engine) {
  const el = engine.stageEl;
  let dragMode = null;
  let activePointerId = null;

  const onContextMenu = (e) => e.preventDefault();
  el.addEventListener('contextmenu', onContextMenu);

  const onPointerDown = (e) => {
    if (engine._recordAnim || activePointerId !== null) return;
    const isPanTrigger = e.button === 2 || e.button === 1 || (e.button === 0 && (e.shiftKey || e.altKey));
    if (isPanTrigger) {
      dragMode = 'pan';
      engine.dragging = true;
      el.classList.add('panning');
    } else if (e.button === 0) {
      dragMode = 'rotate';
      engine.dragging = true;
      engine.auto = false;
      el.classList.add('rotating');
    } else {
      return;
    }
    activePointerId = e.pointerId;
    engine.lastPointer = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
    el.focus({ preventScroll: true });
    engine._emitState();
  };
  el.addEventListener('pointerdown', onPointerDown);

  const onPointerMove = (e) => {
    if (!dragMode || e.pointerId !== activePointerId || engine._recordAnim) return;
    const dx = e.clientX - engine.lastPointer.x;
    const dy = e.clientY - engine.lastPointer.y;
    if (dragMode === 'rotate') {
      engine.targetY += dx * 0.008;
      engine.targetX = THREE.MathUtils.clamp(engine.targetX + dy * 0.0055, -0.52, 0.52);
    } else if (dragMode === 'pan') {
      const panScale = (14.0 / Math.max(el.clientHeight, 300)) / engine.targetZoom;
      engine.targetPanX = THREE.MathUtils.clamp(engine.targetPanX + dx * panScale, -6, 6);
      engine.targetPanY = THREE.MathUtils.clamp(engine.targetPanY - dy * panScale, -5, 5);
    }
    engine.lastPointer = { x: e.clientX, y: e.clientY };
  };
  el.addEventListener('pointermove', onPointerMove);

  const endDrag = (e) => {
    if (activePointerId !== null && e?.pointerId !== undefined && e.pointerId !== activePointerId) return;
    dragMode = null;
    activePointerId = null;
    engine.dragging = false;
    el.classList.remove('rotating', 'panning');
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('lostpointercapture', endDrag);

  const onWheel = (e) => {
    e.preventDefault();
    if (engine._recordAnim) return;
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
    const zoomStep = e.ctrlKey ? 0.0085 : 0.0012;
    engine.setZoom(engine.targetZoom - rawDelta * zoomStep);
  };
  el.addEventListener('wheel', onWheel, { passive: false });

  // macOS Safari native two-finger pinch gesture zoom
  let gestureBaseZoom = null;
  const onGestureStart = (e) => {
    e.preventDefault();
    if (engine._recordAnim) return;
    gestureBaseZoom = engine.targetZoom;
  };
  const onGestureChange = (e) => {
    e.preventDefault();
    if (engine._recordAnim || gestureBaseZoom === null) return;
    engine.setZoom(gestureBaseZoom * (e.scale || 1));
  };
  const onGestureEnd = (e) => {
    e.preventDefault();
    gestureBaseZoom = null;
  };
  el.addEventListener('gesturestart', onGestureStart, { passive: false });
  el.addEventListener('gesturechange', onGestureChange, { passive: false });
  el.addEventListener('gestureend', onGestureEnd, { passive: false });

  const onKeyDown = (e) => {
    if (engine._recordAnim) return;
    if (e.isComposing || e.keyCode === 229) return;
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
  };
  window.addEventListener('keydown', onKeyDown);

  return () => {
    el.removeEventListener('contextmenu', onContextMenu);
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    el.removeEventListener('pointerup', endDrag);
    el.removeEventListener('pointercancel', endDrag);
    el.removeEventListener('lostpointercapture', endDrag);
    el.removeEventListener('wheel', onWheel);
    el.removeEventListener('gesturestart', onGestureStart);
    el.removeEventListener('gesturechange', onGestureChange);
    el.removeEventListener('gestureend', onGestureEnd);
    window.removeEventListener('keydown', onKeyDown);
  };
}
