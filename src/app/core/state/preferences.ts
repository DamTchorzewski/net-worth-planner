import { DOCUMENT } from "@angular/common";
import { effect, inject, Injectable, signal } from "@angular/core";

const NBP_KEY = "wl-nbp";

/**
 * Preferences of this browser that are not part of the plan: whether WealthLab may ask the NBP for
 * exchange rates (off by default, the one request that ever leaves the browser).
 */
@Injectable({ providedIn: "root" })
export class Preferences {
  private readonly storage = inject(DOCUMENT).defaultView?.localStorage;
  readonly nbp = signal(this.read(NBP_KEY) === "on");

  constructor() {
    effect(() => this.write(NBP_KEY, this.nbp() ? "on" : null));
  }

  /** Forgets every preference (Settings → Delete all data). */
  clear(): void {
    this.nbp.set(false);
  }

  private read(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string | null): void {
    try {
      if (value === null) this.storage?.removeItem(key);
      else this.storage?.setItem(key, value);
    } catch {
      // Blocked storage (private mode): the preference lasts for this visit.
    }
  }
}
