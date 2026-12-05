export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private wheelDelta = 0;
  private isDragging = false;
  private dragMoved = 0;
  private pointerLocked = false;
  private leftClickQueued = false;
  private mouseDownLeft = false;
  private enabled = false;
  private gameplayBlocked = false;
  private canvas: HTMLCanvasElement;
  private onPauseRequested?: () => void;

  constructor(canvas: HTMLCanvasElement, onPauseRequested?: () => void) {
    this.canvas = canvas;
    this.onPauseRequested = onPauseRequested;
    this.bindEvents();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.justPressed.clear();
      this.isDragging = false;
      this.leftClickQueued = false;
      this.mouseDownLeft = false;
      this.mouseDeltaX = 0;
      this.mouseDeltaY = 0;
    }
  }

  public setGameplayBlocked(blocked: boolean): void {
    this.gameplayBlocked = blocked;
    if (blocked) {
      this.keys.clear();
      this.isDragging = false;
      this.leftClickQueued = false;
      this.mouseDownLeft = false;
      this.mouseDeltaX = 0;
      this.mouseDeltaY = 0;
    }
  }

  public requestPointerLock(): void {
    if (document.pointerLockElement !== this.canvas) {
      try {
        const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Pointer lock may be rejected in headless/non-gesture contexts; drag-look still works.
          });
        }
      } catch {
        // Ignore pointer lock rejection
      }
    }
  }

  public releasePointerLock(): void {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public isKeyDown(code: string): boolean {
    return this.enabled && !this.gameplayBlocked && this.keys.has(code);
  }

  public consumeJustPressed(code: string, allowWhenBlocked = false): boolean {
    if (!this.enabled) return false;
    if (this.gameplayBlocked && !allowWhenBlocked) return false;
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  public consumeMouseDelta(): { dx: number; dy: number } {
    const dx = this.gameplayBlocked ? 0 : this.mouseDeltaX;
    const dy = this.gameplayBlocked ? 0 : this.mouseDeltaY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { dx, dy };
  }

  public consumeWheelDelta(): number {
    const w = this.gameplayBlocked ? 0 : this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }

  public consumeAttackPressed(): boolean {
    if (!this.enabled || this.gameplayBlocked) {
      this.leftClickQueued = false;
      return false;
    }
    const keyHit = this.consumeJustPressed('KeyQ') || this.consumeJustPressed('KeyJ');
    const clickHit = this.leftClickQueued;
    this.leftClickQueued = false;
    return keyHit || clickHit;
  }

  public isAttackHeld(): boolean {
    if (!this.enabled || this.gameplayBlocked) return false;
    return this.keys.has('KeyQ') || this.keys.has('KeyJ') || this.mouseDownLeft;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('wheel', this.handleWheel);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.enabled) {
        this.onPauseRequested?.();
        return;
      }
    }
    if (!this.enabled) return;
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.enabled || this.gameplayBlocked) return;
    if (e.target !== this.canvas) return;
    if (e.button === 0) {
      if (this.pointerLocked) {
        // Already locked: left click attacks/shoots cleanly
        this.leftClickQueued = true;
        this.mouseDownLeft = true;
      } else {
        // First click engages drag-look / pointer lock without accidental punch/shot
        this.isDragging = true;
        this.dragMoved = 0;
        this.requestPointerLock();
      }
    } else if (e.button === 2) {
      this.isDragging = true;
      this.dragMoved = 0;
    }
  };

  private handleMouseUp = (): void => {
    this.isDragging = false;
    this.mouseDownLeft = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.enabled) return;
    if (this.pointerLocked || this.isDragging) {
      const dx = Math.max(-120, Math.min(120, e.movementX || 0));
      const dy = Math.max(-120, Math.min(120, e.movementY || 0));
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      this.mouseDeltaX += dx;
      this.mouseDeltaY += dy;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    this.wheelDelta += Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100);
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.canvas;
    const wasLocked = this.pointerLocked;
    this.pointerLocked = locked;
    if (wasLocked && !locked && this.enabled) {
      this.onPauseRequested?.();
    }
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.isDragging = false;
    this.mouseDownLeft = false;
  };
}
