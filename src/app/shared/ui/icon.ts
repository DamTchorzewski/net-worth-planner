import { Directive, ElementRef, effect, inject, input, Renderer2 } from "@angular/core";
import type { IconNode } from "lucide";

export type { IconNode };

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * A Lucide icon drawn into the host `<svg>`: `<svg [wlIcon]="Plus" [size]="18"></svg>` with the plain
 * icon data of the tree-shakable `lucide` package (`import { Plus } from "lucide"`). One directive for
 * every icon, so the bundle carries only the path data of the icons in use, not a compiled template per
 * icon. Icons are decorative here (each sits next to visible text or an `aria-label` on its button).
 */
@Directive({
  selector: "svg[wlIcon]",
  host: {
    xmlns: SVG_NS,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    focusable: "false",
    "[attr.width]": "size()",
    "[attr.height]": "size()",
    "[attr.stroke-width]": "strokeWidth()",
  },
})
export class Icon {
  readonly wlIcon = input.required<IconNode>();
  readonly size = input(24);
  readonly strokeWidth = input(2);

  constructor() {
    const host = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    effect(() => {
      for (const child of Array.from(host.childNodes)) renderer.removeChild(host, child);
      for (const [tag, attrs] of this.wlIcon()) {
        const element = renderer.createElement(tag, SVG_NS) as SVGElement;
        for (const [name, value] of Object.entries(attrs)) {
          if (value !== undefined) renderer.setAttribute(element, name, String(value));
        }
        renderer.appendChild(host, element);
      }
    });
  }
}
