import { VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';

const keyDirections = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', s: 'down', S: 'down',
};

export function createInput({ canvas, getCamera, canCast, onCast, onAction, onPause, onCheat, isChoosing, onChoose }) {
  const heldDirections = new Set();
  const keysByPointer = new Map();

  function onPointerDown(event) {
    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    const screenX = (event.clientX - bounds.left) * VIEW_WIDTH / bounds.width;
    const screenY = (event.clientY - bounds.top) * VIEW_HEIGHT / bounds.height;
    if (isChoosing()) {
      onChoose({ screenX, screenY });
      return;
    }
    if (!canCast()) return;
    const camera = getCamera();
    onCast(screenX + camera.x, screenY + camera.y);
  }

  function onKeyDown(event) {
    const direction = keyDirections[event.key];
    if (direction) {
      event.preventDefault();
      heldDirections.add(direction);
    }
    if (isChoosing()) {
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < 4) onChoose({ index });
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      onPause();
      return;
    }
    if ((event.key === 'b' || event.key === 'B') && !event.repeat) {
      event.preventDefault();
      onCheat();
      return;
    }
    // Space only acts in terminal states (game over / stage clear), i.e. when casting is disabled.
    if (event.key === ' ' && !canCast()) onAction();
  }

  function onKeyUp(event) {
    const direction = keyDirections[event.key];
    if (direction) heldDirections.delete(direction);
  }

  function onControlDown(event) {
    event.preventDefault();
    const button = event.currentTarget;
    button.setPointerCapture(event.pointerId);
    const direction = button.dataset.direction;
    heldDirections.add(direction);
    keysByPointer.set(event.pointerId, { direction, button });
    button.classList.add('held');
  }

  function releaseControl(event) {
    const control = keysByPointer.get(event.pointerId);
    if (!control) return;
    heldDirections.delete(control.direction);
    control.button.classList.remove('held');
    keysByPointer.delete(event.pointerId);
  }

  function preventDefault(event) { event.preventDefault(); }
  function clear() {
    heldDirections.clear();
    keysByPointer.clear();
    document.querySelectorAll('.control.held').forEach(button => button.classList.remove('held'));
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.querySelectorAll('[data-direction]').forEach(button => button.addEventListener('pointerdown', onControlDown));
  window.addEventListener('pointerup', releaseControl);
  window.addEventListener('pointercancel', releaseControl);
  window.addEventListener('contextmenu', preventDefault);
  window.addEventListener('dblclick', preventDefault);
  window.addEventListener('gesturestart', preventDefault, { passive: false });
  window.addEventListener('gesturechange', preventDefault, { passive: false });
  window.addEventListener('gestureend', preventDefault, { passive: false });

  return { heldDirections, clear };
}
