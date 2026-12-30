// Charge les variables d'environnement depuis le fichier .env
require('dotenv').config();

const path = require('path');
const { Resend } = require('resend');
const { createApp } = require('./app');

const PORT = process.env.PORT || 3000;

const app = createApp({
  resend: new Resend(process.env.RESEND_API_KEY),
  // En développement, le frontend est servi par `ng serve`.
  distDir: process.env.NODE_ENV === 'dev' ? undefined : path.join(__dirname, 'dist')
});

// Uniquement en local : nginx est le seul point d'entrée.
app.listen(PORT, '127.0.0.1', () => console.log(`Server running on port ${PORT}`));
