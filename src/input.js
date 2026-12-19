import { VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';
import { getCanvasButtons, getDirectionControlAt } from './ui.js';

const keyDirections = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', s: 'down', S: 'down',
};

export function createInput({ canvas, getCamera, getState, canCast, canMove, onCast, onAction, onPause, isChoosing, onChoose, onButton }) {
  const heldDirections = new Set();
  const keysByPointer = new Map();

  function onPointerDown(event) {
    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    const screenX = (event.clientX - bounds.left) * VIEW_WIDTH / bounds.width;
    const screenY = (event.clientY - bounds.top) * VIEW_HEIGHT / bounds.height;
    // Buttons may declare a larger `hit` area than they draw (e.g. the pause icon at the edge).
    const button = getCanvasButtons(getState()).find(candidate => {
      const { x, y, width, height } = candidate.hit ?? candidate;
      return screenX >= x && screenX <= x + width && screenY >= y && screenY <= y + height;
    });
    if (button) {
      onButton(button.action);
      return;
    }
    if (isChoosing()) {
      onChoose({ screenX, screenY });
      return;
    }

    const direction = getDirectionControlAt(screenX, screenY);
    if (direction && canMove()) {
      canvas.setPointerCapture(event.pointerId);
      heldDirections.add(direction);
      keysByPointer.set(event.pointerId, direction);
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
    if (event.key === 'Escape') {
      event.preventDefault();
      onPause();
      return;
    }
    if (getState().ready && !getState().element && !getState().upgradeOpen && !getState().libraryOpen) {
      const element = { '1': 'fire', '2': 'ice', '3': 'lightning' }[event.key];
      if (element) {
        event.preventDefault();
        onButton(`choose-${element}`);
        return;
      }
    }
    if (isChoosing()) {
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < 4) onChoose({ index });
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && !event.repeat && !canCast()) {
      event.preventDefault();
      onAction();
      return;
    }
    if ((event.key === 'l' || event.key === 'L') && !event.repeat) {
      event.preventDefault();
      onButton('library');
      return;
    }
  }

  function onKeyUp(event) {
    const direction = keyDirections[event.key];
    if (direction) heldDirections.delete(direction);
  }

  function releaseControl(event) {
    const direction = keysByPointer.get(event.pointerId);
    if (!direction) return;
    heldDirections.delete(direction);
    keysByPointer.delete(event.pointerId);
  }

  function preventDefault(event) { event.preventDefault(); }
  function clear() {
    heldDirections.clear();
    keysByPointer.clear();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerup', releaseControl);
  window.addEventListener('pointercancel', releaseControl);
  window.addEventListener('contextmenu', preventDefault);
  window.addEventListener('dblclick', preventDefault);
  window.addEventListener('gesturestart', preventDefault, { passive: false });
  window.addEventListener('gesturechange', preventDefault, { passive: false });
  window.addEventListener('gestureend', preventDefault, { passive: false });

  return { heldDirections, clear };
}
