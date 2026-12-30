import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideHttpClient(), provideRouter([])]
    });
    fixture = TestBed.createComponent(HomeComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('enregistre le numéro de téléphone tel qu’il est affiché après un collage', () => {
    const field = element.querySelector<HTMLInputElement>('#phoneNumber')!;
    field.value = '0612345678';
    field.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.phoneNumberMail).toBe('06 12 34 56 78');
  });

  it('ouvre le formulaire avec chaque formation du catalogue', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    spyOn(window, 'scrollTo');
    element.querySelectorAll<HTMLElement>('#catalogue button').forEach((button) => button.click());

    const structuredData = document.getElementById('structured-data')!.textContent!;
    const names = navigate.calls.allArgs().map(([, extras]) => extras!.queryParams!['formation'] as string);
    expect(names.length).toBe(6);
    for (const name of names) {
      expect(structuredData).withContext(name).toContain(`"${name}"`);
    }
  });
});
