import { ApplicationInitStatus } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter, TitleStrategy } from "@angular/router";
import { provideI18n } from "./core/i18n/i18n";
import { PageTitleStrategy } from "./core/i18n/page-title";
import { App } from "./app";
import { routes } from "./app.routes";

describe("App", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideI18n(),
        provideRouter(routes),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    }).compileComponents();
    // The messages load asynchronously, as in the browser.
    await TestBed.inject(ApplicationInitStatus).donePromise;
  });

  it("renders the shell with a skip link and the main landmark", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a[href="#main"]')?.textContent).toContain("Przejdź do treści");
    expect(el.querySelector("main#main")).not.toBeNull();
    expect(el.querySelectorAll("nav a").length).toBeGreaterThanOrEqual(9);
  });
});
