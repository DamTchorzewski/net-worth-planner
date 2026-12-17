import { DestroyRef, inject, Injectable, signal } from "@angular/core";

/** Below this width the app uses its phone layout (bottom tab bar, no sidebar): Tailwind's `lg`. */
const PHONE = "(width < 64rem)";

/**
 * Whether the screen gets the phone layout, for the few things CSS cannot switch (chart options).
 * Prerendering and the first paint assume a wide screen; the browser corrects it right away.
 */
@Injectable({ providedIn: "root" })
export class Viewport {
  readonly phone = signal(false);

  constructor() {
    const media = globalThis.matchMedia?.(PHONE);
    if (!media) return;
    this.phone.set(media.matches);
    const listener = (e: MediaQueryListEvent) => this.phone.set(e.matches);
    media.addEventListener("change", listener);
    inject(DestroyRef).onDestroy(() => media.removeEventListener("change", listener));
  }
}
