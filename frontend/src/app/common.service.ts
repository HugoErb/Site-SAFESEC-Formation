import { Injectable } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { MailService } from './mail.service';
import type { SweetAlertOptions } from 'sweetalert2';

@Injectable({
    providedIn: 'root'
})
export class CommonService {

    private sending = false;

    constructor(private mailService: MailService) { }

    get isSending(): boolean {
        return this.sending;
    }

    /**
    * Filtre et formate la saisie d'un numéro de téléphone dans un champ de saisie HTML.
    * Seules les valeurs numériques sont conservées, et un espace est ajouté tous les deux chiffres.
    * L'indicatif français (+33 ou 0033) est remplacé par un 0, puis la saisie est limitée à 10 chiffres.
    * La valeur renvoyée doit être affectée au modèle : modifier le champ ne met pas à jour `ngModel`.
    * 
    * @param event L'événement d'entrée déclenché lors de la saisie dans le champ de saisie.
    *              L'événement doit être de type `Event`.
    */
    formatAndRestrictPhoneInput(event: Event): string {
        const input = event.target as HTMLInputElement;
        const numbers = input.value
            .replace(/^\s*(?:\+|00)\s*33\s*(?:\(0\))?/, '0')
            .replace(/\D/g, '')
            .slice(0, 10);
        const formattedValue = numbers.match(/\d{1,2}/g)?.join(' ') ?? '';

        input.value = formattedValue;
        return formattedValue;
    }

    /**
   * Prépare et envoie un email à l'aide d'un service de messagerie. 
   * Avant l'envoi, on vérifie les entrées pour s'assurer qu'elles sont valides en utilisant la méthode `validateInputs`. 
   * Si les validations échouent, l'envoi est interrompu. Si les validations réussissent, les données sont envoyées au service de messagerie. 
   * Les réactions aux réponses du service de messagerie, qu'elles soient réussies ou en erreur, sont gérées via des alertes à l'utilisateur.
   */
    async sendMail(inputLabelMap: Map<string, string>, trainingRequest: boolean): Promise<boolean> {

        if (this.sending) {
            return false;
        }

        // On vérifie les données
        const areInputsValid = await this.validateInputs(inputLabelMap);
        if (!areInputsValid) {
            return false;
        }

        const mailData = this.createMailData(inputLabelMap);
        this.sending = true;

        return new Promise((resolve) => {
            this.mailService.sendMail(mailData, trainingRequest).subscribe({
                next: () => {
                    this.sending = false;
                    void this.showAlert({
                        position: 'top-end',
                        toast: true,
                        icon: 'success',
                        html: '<span class="font-medium text-xl">Message envoyé !</span>',
                        showConfirmButton: false,
                        width: 'auto',
                        timer: 3500
                    });
                    resolve(true);
                },
                error: ({ status }: HttpErrorResponse) => {
                    this.sending = false;
                    void this.showAlert({
                        position: 'top-end',
                        toast: true,
                        icon: 'error',
                        html: `<span class="font-medium text-xl">${status === 429
                            ? 'Trop de demandes envoyées, veuillez réessayer demain.'
                            : 'Erreur lors de l\'envoi du message.'}</span>`,
                        showConfirmButton: false,
                        width: 'auto',
                        timer: status === 429 ? 6000 : 3500
                    });
                    resolve(false);
                }
            });
        });
    }

     /**
   * Vérifie que les champs remplis par l'utilisateur pour l'envoi dans le mail sont dans un format correct.
   * 
   * @returns {Promise<boolean>} Retourne une promesse avec `true` si toutes les validations sont passées, sinon `false`.
   */
    async validateInputs(inputLabelMap: Map<string, string>): Promise<boolean> {
        const emailRegex = /^(?!\.)(?!.*\.\.)[A-Za-z0-9.!#$%&'*+/=?^_\`{|}~-]{1,64}(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
        const phoneNumberRegex = /^(0[1-9]) (\d{2}) (\d{2}) (\d{2}) (\d{2})$/;
        const postalCodeRegex = /^\d{5}$/;

        for (const [label, value] of inputLabelMap.entries()) {
            const trimmedValue = value.trim();
            const lowerCaseLabel = label.toLowerCase();

            // Exclusion du champ optionnel "Informations complémentaires"
            if (lowerCaseLabel === "informations complémentaires") {
                continue;
            }

            // Vérification des champs obligatoires
            if (!trimmedValue) {
                this.showValidationError(`Le champ "${label}" est obligatoire.`);
                return false;
            }

            // Vérifications pour l'email
            if (lowerCaseLabel.includes('email')) {
                if (!emailRegex.test(trimmedValue)) {
                    this.showValidationError('Le format de l\'adresse email est invalide.');
                    return false;
                }
            }
            // Vérification pour le numéro de téléphone
            else if (lowerCaseLabel.includes('téléphone')) {
                if (!phoneNumberRegex.test(trimmedValue)) {
                    this.showValidationError('Le format du numéro de téléphone est invalide.');
                    return false;
                }
            }
            // Vérification pour le code postal
            else if (lowerCaseLabel.includes('code postal')) {
                const postalCodeValue = parseInt(trimmedValue, 10);
                if (!postalCodeRegex.test(trimmedValue) || postalCodeValue < 1000 || postalCodeValue > 98890) {
                    this.showValidationError('Le code postal est invalide.');
                    return false;
                }
            }
            // Vérification pour le nombre de personnes
            else if (lowerCaseLabel.includes('nombre de personnes')) {
                const numberOfPeople = parseInt(trimmedValue, 10);
                if (isNaN(numberOfPeople) || numberOfPeople < 6 || numberOfPeople > 12) {
                    this.showValidationError('Le nombre de personnes doit être un entier entre 6 et 12.');
                    return false;
                }
            }
            // Vérification pour le numéro de SIRET
            else if (lowerCaseLabel.includes('numéro siret')) {
                const siret = parseInt(trimmedValue, 10);
                if (isNaN(siret) || !/^\d{14}$/.test(trimmedValue)) {
                    this.showValidationError('Le numéro de SIRET doit être un numéro de 14 chiffres.');
                    return false;
                }
            }
        }

        return true;
    }

    /**
    * Affiche une erreur de validation avec un message spécifique.
    * 
    * @param message Le message à afficher dans l'alerte.
    */
    private showValidationError(message: string): void {
        void this.showAlert({
            icon: 'error',
            title: 'Erreur de saisie',
            text: message,
            confirmButtonColor: "#3B82F6"
        });
    }

    private async showAlert(options: SweetAlertOptions): Promise<void> {
        const { default: Swal } = await import('sweetalert2/dist/sweetalert2.esm.all.js');
        await Swal.fire(options);
    }

    /**
    * Crée un objet de données mail en mappant les labels des champs de saisie à leurs valeurs.
    *
    * @returns L'objet `mailData` contenant les données des champs sous forme d'objets avec des clés appropriées.
    *                Les clés sont des versions normalisées des labels des champs, et les valeurs sont celles entrées par l'utilisateur.
    */
    public createMailData(inputLabelMap: Map<string, string>): Record<string, string> {
        const mailData: Record<string, string> = {};
        inputLabelMap.forEach((value, key) => {
            const objectKey = this.convertLabelToObjectKey(key);
            mailData[objectKey] = value.trim();
        });
        return mailData;
    }

    /**
    * Convertit un label textuel en une clé d'objet utilisable.
    * Cette méthode normalise le label pour retirer les accents et autres signes diacritiques,
    * puis convertit le texte en minuscules et élimine les espaces blancs pour former une clé d'objet.
    *
    * @param {string} label - Le label textuel à convertir en clé d'objet.
    * @returns {string} La clé d'objet obtenue après la normalisation, le nettoyage des diacritiques,
    *                   la mise en minuscules et la suppression des espaces.
    */
    convertLabelToObjectKey(label: string): string {
        const normalizedLabel = label.normalize("NFD").replace(/[\u0300-\u036f]/g, '');
        return normalizedLabel.toLowerCase().replace(/\s+/g, '');
    }
}
