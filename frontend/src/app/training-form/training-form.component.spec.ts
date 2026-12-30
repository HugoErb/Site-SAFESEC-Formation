import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TrainingFormComponent } from './training-form.component';

describe('TrainingFormComponent', () => {
  let fixture: ComponentFixture<TrainingFormComponent>;
  let element: HTMLElement;

  async function create(formation?: string): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TrainingFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(formation ? { formation } : {}) } }
        }
      ]
    });
    fixture = TestBed.createComponent(TrainingFormComponent);
    element = fixture.nativeElement;
    await refresh();
  }

  async function refresh(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const get = <T extends HTMLElement>(selector: string) => element.querySelector<T>(selector)!;
  const calendarIsOpen = () => element.textContent!.includes('Lun');

  function availableDay(): HTMLElement {
    // Le mois suivant ne contient aucune date passée.
    fixture.componentInstance.setNextMonth();
    fixture.detectChanges();
    return Array.from(element.querySelectorAll<HTMLElement>('.group')).find((cell) => cell.textContent!.trim() === '15')!;
  }

  it('laisse choisir la formation quand la page est ouverte directement', async () => {
    await create();
    const field = get<HTMLSelectElement>('#chosenTrainingName');
    expect(field.disabled).toBeFalse();
    expect(field.options?.length).toBe(7);

    field.value = field.options[3].value;
    field.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.chosenTrainingName).toBe('Sauvetage Secourisme du Travail (SST)');
  });

  it('présélectionne la formation reçue de l’accueil', async () => {
    await create('Sécurisation de site');
    expect(get<HTMLSelectElement>('#chosenTrainingName').selectedOptions?.[0].textContent!.trim()).toBe('Sécurisation de site');
  });

  it('ignore une formation inconnue', async () => {
    await create('Texte injecté');
    expect(fixture.componentInstance.chosenTrainingName).toBe('');
  });

  it('enregistre le numéro de téléphone tel qu’il est affiché après un collage', async () => {
    await create();
    const field = get<HTMLInputElement>('#phoneNumberMail');
    field.value = '0612345678';
    field.dispatchEvent(new Event('input'));
    expect(field.value).toBe('06 12 34 56 78');
    expect(fixture.componentInstance.phoneNumberMail).toBe('06 12 34 56 78');
  });

  it('rouvre le calendrier après le choix d’une date', async () => {
    await create();
    const field = get<HTMLInputElement>('#trainingDateMail');
    field.dispatchEvent(new Event('focus'));
    field.click();
    fixture.detectChanges();
    expect(calendarIsOpen()).toBeTrue();

    availableDay().click();
    await refresh();
    expect(field.value).toMatch(/^15\/\d{2}\/\d{4}$/);
    expect(calendarIsOpen()).toBeFalse();

    field.click();
    fixture.detectChanges();
    expect(calendarIsOpen()).toBeTrue();
  });

  it('permet d’utiliser le calendrier au clavier', async () => {
    await create();
    const field = get<HTMLInputElement>('#trainingDateMail');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    field.dispatchEvent(enter);
    fixture.detectChanges();
    expect(enter.defaultPrevented).withContext('Entrée ne doit pas envoyer le formulaire').toBeTrue();
    expect(calendarIsOpen()).toBeTrue();
    expect(availableDay().tagName).toBe('BUTTON');

    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(calendarIsOpen()).toBeFalse();
  });

  it('ferme le calendrier quand le focus quitte le champ', async () => {
    await create();
    const field = get<HTMLInputElement>('#trainingDateMail');
    field.click();
    fixture.detectChanges();
    field.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: get('#jobTrainedMail') }));
    fixture.detectChanges();
    expect(calendarIsOpen()).toBeFalse();
  });
});
