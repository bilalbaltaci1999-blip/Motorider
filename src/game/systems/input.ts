import type { InputState } from '../types';

export type TouchControlAction = 'throttle' | 'frontBrake' | 'rearBrake' | 'boost' | 'left' | 'right';

export interface InputCallbacks {
  onRestart?: () => void;
  onTogglePause?: () => void;
  onCycleCamera?: () => void;
  onToggleMute?: () => void;
  onInteract?: () => void;
}

export class InputManager {
  private readonly keys: Record<string, boolean> = {};
  private readonly touch: Record<TouchControlAction, boolean> = {
    throttle: false,
    frontBrake: false,
    rearBrake: false,
    boost: false,
    left: false,
    right: false,
  };
  private readonly callbacks: InputCallbacks;
  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundBlur: () => void;

  constructor(callbacks: InputCallbacks = {}) {
    this.callbacks = callbacks;

    this.boundKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (code === 'KeyR') this.callbacks.onRestart?.();
        if (code === 'Escape' || code === 'KeyP') this.callbacks.onTogglePause?.();
        if (code === 'KeyC') this.callbacks.onCycleCamera?.();
        if (code === 'KeyM') this.callbacks.onToggleMute?.();
        if (code === 'KeyE') this.callbacks.onInteract?.();
      }

      this.keys[code] = true;
    };

    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    this.boundBlur = () => {
      this.clearAll();
    };

    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
  }

  public setTouchControl(action: TouchControlAction, active: boolean): void {
    this.touch[action] = active;
  }

  public clearAll(): void {
    for (const k of Object.keys(this.keys)) {
      this.keys[k] = false;
    }
    this.touch.throttle = false;
    this.touch.frontBrake = false;
    this.touch.rearBrake = false;
    this.touch.boost = false;
    this.touch.left = false;
    this.touch.right = false;
  }

  public getState(out: InputState): InputState {
    out.throttle = Boolean(this.keys.KeyW || this.keys.ArrowUp || this.touch.throttle);
    out.frontBrake = Boolean(this.keys.KeyS || this.keys.ArrowDown || this.touch.frontBrake);
    out.rearBrake = Boolean(this.keys.Space || this.touch.rearBrake);
    out.boost = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || this.touch.boost);
    out.left = Boolean(this.keys.KeyA || this.keys.ArrowLeft || this.touch.left);
    out.right = Boolean(this.keys.KeyD || this.keys.ArrowRight || this.touch.right);
    return out;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
  }
}
