'use strict';

const path = require('path');
const express = require('express');               // Framework web pour gérer les requêtes HTTP
const rateLimit = require('express-rate-limit');  // Middleware pour limiter le nombre de requêtes
const { isValidEmail } = require('./email-validation');

const MAX_LONG_TEXT = 5000;
const PAGES = new Set(['home', 'training-form', 'legal-information']);

const isNonEmptyString = (value, maxLength) => (
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength
);
const isOptionalString = (value, maxLength) => value === undefined || (
  typeof value === 'string' && value.length <= maxLength
);
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

/**
 * Choisit la durée de cache d'un fichier statique.
 * Seuls les fichiers dont le nom change à chaque build peuvent être gardés un an.
 */
function getCacheControl(filePath) {
  if (/\.[0-9a-f]{16}\.(?:js|css)$/.test(filePath)) {
    return 'public, max-age=31536000, immutable';
  }
  return /\.(?:html|pdf)$/.test(filePath) ? 'no-cache' : 'public, max-age=86400';
}

/**
 * Crée l'application Express.
 *
 * @param {object} options
 * @param {object} options.resend Client Resend utilisé pour envoyer les e-mails.
 * @param {string} [options.distDir] Dossier du build Angular à servir, absent en développement.
 */
function createApp({ resend, distDir }) {
  const app = express();

  app.disable('x-powered-by');
  // nginx tourne sur la même machine : l'adresse du visiteur est lue dans X-Forwarded-For.
  app.set('trust proxy', 'loopback');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });

  // Analyse du corps des requêtes au format JSON avec une limite adaptée aux formulaires.
  app.use(express.json({ limit: '32kb' }));

  // Limite commune aux deux formulaires. Les saisies refusées (400) n'envoient rien et ne comptent pas.
  const limiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    max: 5,
    skipFailedRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode !== 400,
    message: 'Trop de requêtes depuis cette IP, veuillez réessayer demain.'
  });
  app.use(['/send-mail', '/send-mail-training-request'], limiter);

  async function sendEmail(message) {
    const { error } = await resend.emails.send(message);
    if (error) {
      throw new Error(error.message);
    }
  }

  // Envoie la demande à l'administrateur, puis une confirmation à l'utilisateur.
  async function sendEmails(msgToAdmin, msgToUser, res) {
    try {
      await sendEmail(msgToAdmin);
    } catch (error) {
      console.error('Erreur envoi email :', error);
      return res.status(500).json({ error: 'Impossible d’envoyer la demande.' });
    }

    // La demande est reçue : une confirmation en échec ne doit pas pousser l'utilisateur à la renvoyer.
    try {
      await sendEmail(msgToUser);
    } catch (error) {
      console.error('Erreur envoi confirmation :', error);
    }
    return res.status(200).json({ message: 'Demande envoyée avec succès.' });
  }

  // Route 1 : formulaire de contact
  app.post('/send-mail', async (req, res) => {
    const {
      nometprenom: name,
      adresseemail: email,
      telephone: phoneNumber,
      message
    } = req.body ?? {};

    if (!isNonEmptyString(name, 120)
      || !isNonEmptyString(phoneNumber, 32)
      || !isNonEmptyString(message, MAX_LONG_TEXT)
      || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Champs manquants ou invalides.' });
    }

    const msgToAdmin = {
      to: process.env.ADMIN_EMAIL,
      from: process.env.SENDER_EMAIL,
      replyTo: email, // l'administrateur pourra répondre directement
      subject: `Nouveau message de ${name.replace(/[\r\n]/g, ' ')}`,
      text: `Nouveau message de ${name} :\n\nNom : ${name}\nEmail : ${email}\nNuméro de tél : ${phoneNumber}\n\nMessage : ${message}\n\nCet e-mail a été envoyé automatiquement. Y répondre écrit directement à l'expéditeur du message.`
    };

    const msgToUser = {
      to: email,
      from: process.env.SENDER_EMAIL,
      subject: 'SAFESEC Formation - Réception de votre message',
      text: 'Bonjour !\n\nNous avons bien reçu votre message. Nous allons l\'examiner et nous y répondrons dans les plus brefs délais.\nEn attendant, vous pouvez visiter le site internet ou mon LinkedIn. Merci pour votre confiance !\n\nChristophe ERIBON via SAFESEC Formation\n\nCet e-mail a été envoyé automatiquement, merci de ne pas y répondre.'
    };

    return sendEmails(msgToAdmin, msgToUser, res);
  });

  // Route 2 : demande de formation
  app.post('/send-mail-training-request', async (req, res) => {
    const {
      ville: city,
      codepostal: postalCode,
      pays: country,
      adressedelaformation: trainingAddress,
      nom: referentName,
      email,
      telephone: phoneNumber,
      entreprise: companyName,
      numerosiret: companySiret,
      formationchoisie: chosenTraining,
      nombredepersonnes: personNumber,
      metierforme: workTrained,
      datesouhaiteedelaformation: trainingDate,
      informationscomplementaires
    } = req.body ?? {};

    const requiredFields = [
      [city, 120], [postalCode, 16], [country, 80], [trainingAddress, 255],
      [referentName, 120], [phoneNumber, 32], [companyName, 160], [companySiret, 14],
      [chosenTraining, 160], [personNumber, 2], [workTrained, 160], [trainingDate, 32]
    ];
    if (!requiredFields.every(([value, maxLength]) => isNonEmptyString(value, maxLength))
      || !isOptionalString(informationscomplementaires, MAX_LONG_TEXT)
      || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Champs manquants ou invalides.' });
    }

    const moreInformation = informationscomplementaires?.trim() || 'Aucune';

    const msgToAdmin = {
      to: process.env.ADMIN_EMAIL,
      from: process.env.SENDER_EMAIL,
      replyTo: email,
      subject: `Nouvelle demande de formation de ${referentName.replace(/[\r\n]/g, ' ')}`,
      html: `
        Nouvelle demande de formation de ${escapeHtml(referentName)} pour ${escapeHtml(companyName)}.<br><br>

        Ville : ${escapeHtml(city)}<br>
        Code postal : ${escapeHtml(postalCode)}<br>
        Pays : ${escapeHtml(country)}<br>
        Adresse de la formation : ${escapeHtml(trainingAddress)}<br>
        <a href="https://www.viamichelin.fr/itineraires/" target="_blank">Voir l'itinéraire et le coût du trajet</a><br><br>

        Nom du référent : ${escapeHtml(referentName)}<br>
        Email : ${escapeHtml(email)}<br>
        Téléphone : ${escapeHtml(phoneNumber)}<br>
        Entreprise : ${escapeHtml(companyName)}<br>
        SIRET : ${escapeHtml(companySiret)}<br><br>

        Formation choisie : ${escapeHtml(chosenTraining)}<br>
        Nombre de personnes : ${escapeHtml(personNumber)}<br>
        Métier formé : ${escapeHtml(workTrained)}<br>
        Date souhaitée de la formation : ${escapeHtml(trainingDate)}<br>
        Informations complémentaires : ${escapeHtml(moreInformation)}<br><br>

        Cet e-mail a été envoyé automatiquement. Y répondre écrit directement au référent.
        `
    };

    // L'adresse n'est pas vérifiée : ne reprendre ici aucun texte saisi, pour ne pas servir de relais de spam.
    const msgToUser = {
      to: email,
      from: process.env.SENDER_EMAIL,
      subject: 'SAFESEC Formation - Votre demande de formation',
      text: 'Bonjour !\n\nNous avons bien reçu votre demande de formation. Nous allons l\'examiner et nous vous répondrons dans les plus brefs délais.\n\nMerci pour votre confiance !\n\nChristophe ERIBON via SAFESEC Formation\n\nCet e-mail a été envoyé automatiquement, merci de ne pas y répondre.'
    };

    return sendEmails(msgToAdmin, msgToUser, res);
  });

  // Service du build Angular en production
  if (distDir) {
    app.use(express.static(distDir, {
      redirect: false,
      setHeaders: (res, filePath) => res.setHeader('Cache-Control', getCacheControl(filePath))
    }));

    app.get('*', (req, res) => {
      const page = req.path.replace(/^\/+|\/+$/g, '');
      const isKnownPage = PAGES.has(page);

      // Ne rediriger que vers une page connue : une adresse libre permettrait de renvoyer vers un autre site.
      if (isKnownPage && req.path !== `/${page}`) {
        const queryIndex = req.url.indexOf('?');
        return res.redirect(301, `/${page}${queryIndex === -1 ? '' : req.url.slice(queryIndex)}`);
      }

      res.setHeader('Cache-Control', 'no-cache');
      return res.status(isKnownPage || !page ? 200 : 404).sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

module.exports = { createApp };
