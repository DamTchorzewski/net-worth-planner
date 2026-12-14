import { ChangeDetectionStrategy, Component } from "@angular/core";

/**
 * The WealthLab mark: one path that forks into four futures (the multiverse), drawn in the four
 * scenario colours. Decorative next to the visible name, so it is hidden from assistive technology.
 */
@Component({
  selector: "wl-logo",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
      <path
        d="M3 22 H12"
        stroke="var(--wl-ink)"
        stroke-width="2.5"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M12 22 C18 22 20 6 29 5"
        stroke="var(--wl-s1)"
        stroke-width="2.5"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M12 22 C18 22 21 13 29 12"
        stroke="var(--wl-s2)"
        stroke-width="2.5"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M12 22 C18 22 22 19 29 19"
        stroke="var(--wl-s3)"
        stroke-width="2.5"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M12 22 C18 22 22 26 29 27"
        stroke="var(--wl-s4)"
        stroke-width="2.5"
        stroke-linecap="round"
        fill="none"
      />
      <circle cx="12" cy="22" r="2.6" fill="var(--wl-ink)" />
    </svg>
  `,
  host: { class: "inline-flex shrink-0" },
})
export class Logo {}
