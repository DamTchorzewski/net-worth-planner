import { Injectable } from "@angular/core";

/** Today's date as YYYY-MM-DD in Europe/Warsaw; a service so tests can fix it. */
@Injectable({ providedIn: "root" })
export class Clock {
  today(): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
  }
}
