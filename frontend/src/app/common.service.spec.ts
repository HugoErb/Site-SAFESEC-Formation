import { HttpErrorResponse } from '@angular/common/http';
import { throwError } from 'rxjs';
import Swal from 'sweetalert2/dist/sweetalert2.esm.all.js';
import { CommonService } from './common.service';
import { MailService } from './mail.service';

describe('CommonService', () => {
  let mailService: jasmine.SpyObj<MailService>;
  let service: CommonService;

  beforeEach(() => {
    mailService = jasmine.createSpyObj<MailService>('MailService', ['sendMail']);
    service = new CommonService(mailService);
  });

  function format(value: string): string {
    const input = document.createElement('input');
    input.value = value;
    service.formatAndRestrictPhoneInput({ target: input } as unknown as Event);
    return input.value;
  }

  it('formate un numéro national', () => {
    expect(format('0612345678')).toBe('06 12 34 56 78');
    expect(format('06 12 3')).toBe('06 12 3');
  });

  it('convertit un numéro français au format international', () => {
    for (const value of ['+33612345678', '+33 6 12 34 56 78', '+33 (0)6 12 34 56 78', '0033612345678']) {
      expect(format(value)).withContext(value).toBe('06 12 34 56 78');
    }
  });

  it('retire les espaces superflus des données envoyées', () => {
    expect(service.createMailData(new Map([['Nom et prénom', '  Jeanne  ']]))).toEqual({ nometprenom: 'Jeanne' });
  });

  async function alertAfterError(status: number): Promise<string> {
    const fire = spyOn(Swal, 'fire').and.resolveTo();
    mailService.sendMail.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
    expect(await service.sendMail(new Map([['Message', 'Bonjour']]), false)).toBeFalse();
    await new Promise((resolve) => setTimeout(resolve, 50));
    return JSON.stringify(fire.calls.mostRecent().args);
  }

  it('explique que la limite d’envois est atteinte', async () => {
    expect(await alertAfterError(429)).toContain('demain');
  });

  it('garde un message générique pour les autres erreurs', async () => {
    expect(await alertAfterError(500)).toContain('Erreur lors de l');
  });
});
