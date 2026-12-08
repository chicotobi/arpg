import { VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';

const keyDirections = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', s: 'down', S: 'down',
};

export function createInput({ canvas, getCamera, canCast, onCast, onAction }) {
  const heldDirections = new Set();
  const keysByPointer = new Map();

  function onPointerDown(event) {
    event.preventDefault();
    if (!canCast()) return;
    const bounds = canvas.getBoundingClientRect();
    const camera = getCamera();
    onCast(
      (event.clientX - bounds.left) * VIEW_WIDTH / bounds.width + camera.x,
      (event.clientY - bounds.top) * VIEW_HEIGHT / bounds.height + camera.y,
    );
  }

  function onKeyDown(event) {
    const direction = keyDirections[event.key];
    if (direction) {
      event.preventDefault();
      heldDirections.add(direction);
    }
    if (event.key === ' ' && (eventTargetIsGameOver() || eventTargetIsComplete())) onAction();
  }

  // The host provides state through canCast; action keys are only actionable in a terminal state.
  // These callbacks avoid giving the input module ownership of game state.
  function eventTargetIsGameOver() { return !canCast() && !eventTargetIsComplete(); }
  function eventTargetIsComplete() { return !canCast() && onAction.levelComplete?.() === true; }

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

  return { heldDirections, clear };
}
