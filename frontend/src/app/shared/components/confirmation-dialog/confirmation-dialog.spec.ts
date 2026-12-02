import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmationDialog } from './confirmation-dialog';

describe('ConfirmationDialog', () => {
  let fixture: ComponentFixture<ConfirmationDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmationDialog],
    }).compileComponents();
    fixture = TestBed.createComponent(ConfirmationDialog);
  });

  it('renders configurable dialog content and focuses the safe cancel action', () => {
    fixture.componentRef.setInput('title', 'Delete employee?');
    fixture.componentRef.setInput('message', 'This cannot be undone.');
    fixture.componentRef.setInput('itemDescription', 'Avery Morgan');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const dialog = element.querySelector('dialog')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(element.textContent).toContain('Delete employee?');
    expect(element.textContent).toContain('This cannot be undone.');
    expect(element.textContent).toContain('Avery Morgan');
    expect(document.activeElement).toBe(element.querySelector('.cancel-button'));
  });

  it('emits confirm and cancel events without taking ownership of the action', () => {
    fixture.detectChanges();
    const confirm = vi.fn();
    const cancel = vi.fn();
    fixture.componentInstance.confirm.subscribe(confirm);
    fixture.componentInstance.dismiss.subscribe(cancel);

    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    expect(confirm).toHaveBeenCalledTimes(1);
    element.querySelector<HTMLButtonElement>('.cancel-button')!.click();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('prevents confirm and Escape cancellation while loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    const cancel = vi.fn();
    const confirm = vi.fn();
    fixture.componentInstance.dismiss.subscribe(cancel);
    fixture.componentInstance.confirm.subscribe(confirm);
    const element = fixture.nativeElement as HTMLElement;
    const confirmButton = element.querySelector<HTMLButtonElement>('.confirm-button')!;
    expect(confirmButton.disabled).toBe(true);
    confirmButton.click();
    expect(confirm).not.toHaveBeenCalled();

    const escape = new Event('cancel', { cancelable: true });
    element.querySelector('dialog')!.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(cancel).not.toHaveBeenCalled();
  });
});
