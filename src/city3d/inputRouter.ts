import { CameraMode } from '../city/types';
import { DEFAULT_KEY_BINDINGS } from '../interaction/interactionCatalog';
import { InteractionKeyBindings } from '../interaction/types';

export interface UnifiedInputFrame {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward = +1)
  lookDeltaX: number; // radians/step
  lookDeltaY: number; // radians/step
  zoomDelta: number;
  sprint: boolean;
  interactPressed: boolean;
  confirmPressed: boolean;
  dropOrCancelPressed: boolean;
  toggleAudioMutePressed: boolean;
  toggleModePressed: boolean;
  toggleStylePressed: boolean;
  toggleHudPressed: boolean;
  rotatePressed: boolean;
  buildModePressed: boolean;
}

/**
 * Shared Input Architecture: merges PC Keyboard/Mouse, Gamepad, and Mobile Virtual Touch
 * under explicit CameraMode ownership so exploration movement never fires in management mode.
 */
export class UnifiedInputRouter {
  private keys: Record<string, boolean> = {};
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private lookAccumX = 0;
  private lookAccumY = 0;
  private zoomAccum = 0;
  private queuedInteract = false;
  private queuedConfirm = false;
  private queuedDropOrCancel = false;
  private queuedAudioMute = false;
  private queuedModeToggle = false;
  private queuedStyleToggle = false;
  private queuedHudToggle = false;
  private queuedRotate = false;
  private queuedBuildMode = false;
  private prevGamepadInteract = false;
  private prevGamepadCancel = false;
  private prevGamepadMode = false;

  public sensitivity = 1.0;
  public bindings: InteractionKeyBindings = { ...DEFAULT_KEY_BINDINGS };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys[e.code] = true;
    const k = e.key.toLowerCase();
    if (!e.repeat) {
      if (k === this.bindings.interact) this.queuedInteract = true;
      else if (k === this.bindings.confirm) this.queuedConfirm = true;
      else if (k === this.bindings.dropOrCancel || e.key === 'Escape') this.queuedDropOrCancel = true;
      else if (k === this.bindings.toggleAudioMute) this.queuedAudioMute = true;
      else if (k === 'm') this.queuedModeToggle = true;
      else if (k === 'v') this.queuedStyleToggle = true;
      else if (k === 'h') this.queuedHudToggle = true;
      else if (k === 'r') this.queuedRotate = true;
      else if (k === 'b') this.queuedBuildMode = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  public attach(): () => void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    return () => {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
    };
  }

  public setVirtualJoystick(x: number, y: number) {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public setVirtualSprint(active: boolean) {
    this.virtualSprint = active;
  }

  public addLookDelta(dxPixels: number, dyPixels: number) {
    this.lookAccumX += dxPixels * 0.0055 * this.sensitivity;
    this.lookAccumY += dyPixels * 0.0042 * this.sensitivity;
  }

  public addZoomDelta(delta: number) {
    this.zoomAccum += delta;
  }

  public triggerInteract() {
    this.queuedInteract = true;
  }

  public triggerConfirm() {
    this.queuedConfirm = true;
  }

  public triggerDropOrCancel() {
    this.queuedDropOrCancel = true;
  }

  public triggerToggleAudioMute() {
    this.queuedAudioMute = true;
  }

  public triggerModeToggle() {
    this.queuedModeToggle = true;
  }

  public triggerStyleToggle() {
    this.queuedStyleToggle = true;
  }

  public triggerRotate() {
    this.queuedRotate = true;
  }

  public triggerBuildMode() {
    this.queuedBuildMode = true;
  }

  public consumeFrame(mode: CameraMode, dt: number): UnifiedInputFrame {
    let kbX = 0;
    let kbY = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) kbY += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) kbY -= 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) kbX -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) kbX += 1;

    let gpX = 0;
    let gpY = 0;
    let gpSprint = false;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads?.[0];
      if (pad) {
        if (Math.abs(pad.axes[0] ?? 0) > 0.16) gpX = pad.axes[0];
        if (Math.abs(pad.axes[1] ?? 0) > 0.16) gpY = -(pad.axes[1] ?? 0);
        if (Math.abs(pad.axes[2] ?? 0) > 0.18) {
          this.lookAccumX += pad.axes[2] * 2.2 * this.sensitivity * dt;
        }
        if (Math.abs(pad.axes[3] ?? 0) > 0.18) {
          this.lookAccumY += pad.axes[3] * 1.6 * this.sensitivity * dt;
        }
        gpSprint = Boolean(pad.buttons[4]?.pressed || pad.buttons[2]?.pressed);
        const btnInteract = Boolean(pad.buttons[0]?.pressed);
        const btnCancel = Boolean(pad.buttons[1]?.pressed);
        const btnMode = Boolean(pad.buttons[3]?.pressed || pad.buttons[8]?.pressed);
        if (btnInteract && !this.prevGamepadInteract) this.queuedInteract = true;
        if (btnCancel && !this.prevGamepadCancel) this.queuedDropOrCancel = true;
        if (btnMode && !this.prevGamepadMode) this.queuedModeToggle = true;
        this.prevGamepadInteract = btnInteract;
        this.prevGamepadCancel = btnCancel;
        this.prevGamepadMode = btnMode;
      }
    } catch {
      // Gamepad API unavailable in restricted frames
    }

    const canWalk = mode === 'exploration';
    let moveX = canWalk ? kbX + this.virtualMoveX + gpX : 0;
    let moveY = canWalk ? kbY + this.virtualMoveY + gpY : 0;
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const frame: UnifiedInputFrame = {
      moveX,
      moveY,
      lookDeltaX: this.lookAccumX,
      lookDeltaY: this.lookAccumY,
      zoomDelta: this.zoomAccum,
      sprint:
        canWalk &&
        Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || this.virtualSprint || gpSprint),
      interactPressed: this.queuedInteract,
      confirmPressed: this.queuedConfirm,
      dropOrCancelPressed: this.queuedDropOrCancel,
      toggleAudioMutePressed: this.queuedAudioMute,
      toggleModePressed: this.queuedModeToggle,
      toggleStylePressed: this.queuedStyleToggle,
      toggleHudPressed: this.queuedHudToggle,
      rotatePressed: this.queuedRotate,
      buildModePressed: this.queuedBuildMode,
    };

    this.lookAccumX = 0;
    this.lookAccumY = 0;
    this.zoomAccum = 0;
    this.queuedInteract = false;
    this.queuedConfirm = false;
    this.queuedDropOrCancel = false;
    this.queuedAudioMute = false;
    this.queuedModeToggle = false;
    this.queuedStyleToggle = false;
    this.queuedHudToggle = false;
    this.queuedRotate = false;
    this.queuedBuildMode = false;

    return frame;
  }
}
