import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";

let nextId = 0;

/**
 * A progress ring in the signature gradient with the value in its centre. The figure is drawn for the
 * eye; `label` says the same in words for assistive technology.
 */
@Component({
  selector: "wl-ring",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure
      class="relative mx-auto grid size-44 place-items-center"
      role="img"
      [attr.aria-label]="label()"
    >
      <svg viewBox="0 0 120 120" class="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="var(--wl-s1)" />
            <stop offset="100%" stop-color="var(--wl-s2)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--wl-line)" stroke-width="9" />
        <circle
          class="wl-ring-arc"
          cx="60"
          cy="60"
          r="52"
          fill="none"
          [attr.stroke]="'url(#' + gradientId + ')'"
          stroke-width="9"
          stroke-linecap="round"
          [attr.stroke-dasharray]="circumference"
          [attr.stroke-dashoffset]="offset()"
        />
      </svg>
      <figcaption class="relative text-center" aria-hidden="true">
        <span class="num block text-4xl font-semibold tracking-tight">{{ value() }}</span>
        <span class="block max-w-28 text-xs text-ink-2">{{ caption() }}</span>
      </figcaption>
    </figure>
  `,
  styles: `
    .wl-ring-arc {
      transition: stroke-dashoffset 600ms var(--ease-out);
      filter: drop-shadow(0 0 6px color-mix(in oklch, var(--wl-s2) 45%, transparent));
    }
  `,
})
export class Ring {
  /** 0 to 1; values outside are clamped. */
  readonly progress = input.required<number>();
  readonly value = input.required<string>();
  readonly caption = input<string>("");
  readonly label = input.required<string>();

  protected readonly gradientId = `wl-ring-${nextId++}`;
  protected readonly circumference = 2 * Math.PI * 52;
  protected readonly offset = computed(
    () => this.circumference * (1 - Math.max(0, Math.min(1, this.progress()))),
  );
}
