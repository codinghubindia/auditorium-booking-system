export interface AnimationControllerOptions {
  onTick: (deltaTimeSeconds: number, totalTimeSeconds: number) => void;
  autoPause?: boolean;
  reducedMotionBehavior?: 'pause' | 'slow' | 'ignore';
  frameRateLimit?: number;
}

export class AnimationController {
  private rafId: number | null = null;
  private isRunning = false;
  private isPaused = false;
  private lastTimestamp = 0;
  private totalTime = 0;
  private readonly options: AnimationControllerOptions;
  private mediaQueryList: MediaQueryList | null = null;
  private boundVisibilityHandler: (() => void) | null = null;
  private boundMotionHandler: ((e: MediaQueryListEvent) => void) | null = null;

  constructor(options: AnimationControllerOptions) {
    this.options = {
      autoPause: true,
      reducedMotionBehavior: 'pause',
      frameRateLimit: 60,
      ...options,
    };

    this.setupListeners();
  }

  private setupListeners(): void {
    if (typeof window === 'undefined') return;

    // Handle tab visibility change
    if (this.options.autoPause && typeof document !== 'undefined') {
      this.boundVisibilityHandler = () => {
        if (document.hidden) {
          this.pause();
        } else {
          this.resume();
        }
      };
      document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    }

    // Handle prefers-reduced-motion
    if (window.matchMedia) {
      this.mediaQueryList = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.boundMotionHandler = () => {
        // Force re-evaluation on motion preference toggle
        if (this.isReducedMotionActive() && this.options.reducedMotionBehavior === 'pause') {
          this.pause();
        } else if (!this.isPaused) {
          this.resume();
        }
      };
      if (this.mediaQueryList.addEventListener) {
        this.mediaQueryList.addEventListener('change', this.boundMotionHandler);
      } else {
        // Legacy Safari fallback
        (this.mediaQueryList as any).addListener?.(this.boundMotionHandler);
      }
    }
  }

  public isReducedMotionActive(): boolean {
    if (typeof window === 'undefined' || !this.mediaQueryList) return false;
    return this.mediaQueryList.matches;
  }

  public start(): void {
    if (this.isRunning) return;

    if (this.isReducedMotionActive() && this.options.reducedMotionBehavior === 'pause') {
      // Draw single initial frame
      this.options.onTick(0, this.totalTime);
      return;
    }

    this.isRunning = true;
    this.isPaused = false;
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  public stop(): void {
    this.isRunning = false;
    this.isPaused = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public pause(): void {
    if (!this.isRunning || this.isPaused) return;
    this.isPaused = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resume(): void {
    if (!this.isRunning || !this.isPaused) return;
    if (this.isReducedMotionActive() && this.options.reducedMotionBehavior === 'pause') {
      return;
    }

    this.isPaused = false;
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private loop = (timestamp: number): void => {
    if (!this.isRunning || this.isPaused) return;

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    const targetInterval = this.options.frameRateLimit
      ? 1 / this.options.frameRateLimit
      : 0;

    if (rawDelta >= targetInterval) {
      // Clamp delta to prevent huge jumps after background suspension
      const deltaSeconds = Math.min(rawDelta, 0.1);

      let effectiveSpeedMultiplier = 1.0;
      if (this.isReducedMotionActive()) {
        if (this.options.reducedMotionBehavior === 'pause') {
          this.pause();
          return;
        } else if (this.options.reducedMotionBehavior === 'slow') {
          effectiveSpeedMultiplier = 0.2;
        }
      }

      const scaledDelta = deltaSeconds * effectiveSpeedMultiplier;
      this.totalTime += scaledDelta;
      this.lastTimestamp = timestamp;

      this.options.onTick(scaledDelta, this.totalTime);
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public destroy(): void {
    this.stop();

    if (this.boundVisibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
      this.boundVisibilityHandler = null;
    }

    if (this.mediaQueryList && this.boundMotionHandler) {
      if (this.mediaQueryList.removeEventListener) {
        this.mediaQueryList.removeEventListener('change', this.boundMotionHandler);
      } else {
        (this.mediaQueryList as any).removeListener?.(this.boundMotionHandler);
      }
      this.boundMotionHandler = null;
      this.mediaQueryList = null;
    }
  }
}
