import { VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';
import { getCanvasButtons, getDpadVector, isPointInButton, isPointInDpad } from './ui.js';
import { ELEMENT_KEYS } from './upgrades.js';

const keyDirections = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', s: 'down', S: 'down',
};

export function createInput({ canvas, getCamera, getState, canCast, canMove, onCast, onAction, onPause, isChoosing, onChoose, onButton }) {
  const moveVector = { x: 0, y: 0 };
  const heldKeys = new Set();
  const dpadPointers = new Map();
  const castPointers = new Map();

  function syncMoveVector() {
    const h=k=>heldKeys.has(k)?1:0;
    let x=h("right")-h("left"),y=h("down")-h("up");
    let l=Math.hypot(x,y);if(l){x/=l;y/=l;}
    for(const v of dpadPointers.values()){x+=v.x;y+=v.y;}
    l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}
    moveVector.x=x;moveVector.y=y;}

  function toScreenPoint(event) {
    const b = canvas.getBoundingClientRect();
    if (b.height > b.width) {
      return { screenX: (event.clientY - b.top) * VIEW_WIDTH / b.height, screenY: (b.right - event.clientX) * VIEW_HEIGHT / b.width };
    }
    return { screenX: (event.clientX - b.left) * VIEW_WIDTH / b.width, screenY: (event.clientY - b.top) * VIEW_HEIGHT / b.height };
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    screen.orientation?.lock?.('landscape')?.catch?.(() => {});
    const { screenX, screenY } = toScreenPoint(event);
    // Buttons may declare a larger `hit` area than they draw (e.g. the pause icon at the edge).
    const button = getCanvasButtons(getState()).find(candidate => isPointInButton(candidate, screenX, screenY));
    if (button) {
      onButton(button.action);
      return;
    }
    if (isChoosing()) {
      onChoose({ screenX, screenY });
      return;
    }

    if (canMove() && isPointInDpad(screenX, screenY)) {
      dpadPointers.set(event.pointerId, getDpadVector(screenX, screenY));
      syncMoveVector();
      return;
    }
    if (!canCast()) return;
    castPointers.set(event.pointerId, { x: screenX, y: screenY });
    const camera = getCamera();
    onCast(screenX + camera.x, screenY + camera.y);
  }

  function onPointerMove(event) {
    if (dpadPointers.has(event.pointerId)) {
      const { screenX, screenY } = toScreenPoint(event);
      dpadPointers.set(event.pointerId, getDpadVector(screenX, screenY));
      syncMoveVector();
      return;
    }
    if (castPointers.has(event.pointerId)) {
      const { screenX, screenY } = toScreenPoint(event);
      castPointers.set(event.pointerId, { x: screenX, y: screenY });
    }
  }

  function onKeyDown(event) {
    const direction = keyDirections[event.key];
    if (direction) {
      event.preventDefault();
      heldKeys.add(direction);
      syncMoveVector();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      onPause();
      return;
    }
    if (getState().ready && !getState().element && !getState().upgradeOpen && !getState().libraryOpen) {
      const element = ELEMENT_KEYS[Number(event.key) - 1];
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
    if (direction) {
      heldKeys.delete(direction);
      syncMoveVector();
    }
  }

  function releaseControl(event) {
    castPointers.delete(event.pointerId);
    if (dpadPointers.delete(event.pointerId)) syncMoveVector();
  }

  function getCastTarget() {
    let target = null;
    for (const point of castPointers.values()) target = point;
    return target;
  }

  function preventDefault(event) { event.preventDefault(); }
  function clear() {
    heldKeys.clear();
    dpadPointers.clear();
    castPointers.clear();
    moveVector.x = 0; moveVector.y = 0;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerup', releaseControl);
  window.addEventListener('pointercancel', releaseControl);
  window.addEventListener('blur', clear);
  window.addEventListener('touchstart', preventDefault, { passive: false });
  window.addEventListener('touchmove', preventDefault, { passive: false });
  window.addEventListener('contextmenu', preventDefault);
  window.addEventListener('dblclick', preventDefault);
  window.addEventListener('gesturestart', preventDefault, { passive: false });
  window.addEventListener('gesturechange', preventDefault, { passive: false });
  window.addEventListener('gestureend', preventDefault, { passive: false });

  return { moveVector, getCastTarget, clear };
}
