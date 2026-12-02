import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the workspace navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('nav')?.textContent).toContain('Employees');
    expect(compiled.querySelector('header')?.textContent).toContain('Dashboard');
  });

  it('keeps the closed mobile drawer out of keyboard navigation', () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 600 });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const sidebar = fixture.nativeElement.querySelector('.sidebar') as HTMLElement;
    expect(sidebar.hasAttribute('inert')).toBe(true);
    expect(fixture.nativeElement.querySelector('.main-column').hasAttribute('inert')).toBe(false);

    fixture.destroy();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  });

  it('moves focus into the open drawer, traps Tab, and restores focus after Escape', () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 600 });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    document.body.appendChild(fixture.nativeElement);
    const compiled = fixture.nativeElement as HTMLElement;
    const toggle = compiled.querySelector('.sidebar-toggle') as HTMLButtonElement;
    toggle.focus();
    toggle.click();
    fixture.detectChanges();

    const closeButton = compiled.querySelector('.mobile-close') as HTMLButtonElement;
    expect(document.activeElement).toBe(closeButton);
    expect(compiled.querySelector('.main-column')?.hasAttribute('inert')).toBe(true);

    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    (fixture.componentInstance as unknown as { onDrawerKeydown(event: Event): void }).onDrawerKeydown(tabEvent);
    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(compiled.querySelector('.brand'));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(document.activeElement).toBe(toggle);
    expect(compiled.querySelector('.sidebar')?.hasAttribute('inert')).toBe(true);
    expect(compiled.querySelector('.main-column')?.hasAttribute('inert')).toBe(false);

    fixture.destroy();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  });
});
