#!/bin/bash

set -e

# Charger NVM et rendre npm/pm2 disponibles dans un contexte systemd
export NVM_DIR="/home/ubuntu/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
export PATH="$NVM_DIR/versions/node/$(nvm version)/bin:$PATH"

# Sortie console + fichier log
exec > >(tee -a /home/ubuntu/Site-SAFESEC-Formation/redeploy.log) 2>&1
echo "======== $(date) | Déploiement SAFESec démarré ========"

# Aller dans le bon dossier
cd /home/ubuntu/Site-SAFESEC-Formation || exit 1

# Chemins
dossierRacine=$(pwd)
dossierDistRacine="$dossierRacine/dist"
dossierDistTemp="$dossierRacine/dist-next"
nomApplication="SafesecFormation"

# Déterminer les chemins dynamiques
NPM_CMD=$(which npm)
PM2_CMD=$(which pm2)

if [ -z "$NPM_CMD" ] || [ -z "$PM2_CMD" ]; then
    echo "Erreur : npm ou pm2 est introuvable dans l'environnement NVM"
    exit 1
fi

# Git pull
echo "Récupération des dernières modifications Git..."
git pull origin

# Dépendances du serveur (l'application en cours garde les siennes en mémoire jusqu'au rechargement)
echo "Installation des dépendances du serveur..."
if ! $NPM_CMD ci --omit=dev; then
    echo "Erreur : L'installation des dépendances du serveur a échoué. L'ancien site reste en ligne, mais ne doit pas être redémarré avant une installation réussie."
    exit 1
fi

# Installation reproductible et build du frontend
cd frontend || exit 1
echo "Installation des dépendances frontend..."
if ! $NPM_CMD ci; then
    echo "Erreur : L'installation des dépendances frontend a échoué. L'ancien site reste en ligne."
    exit 1
fi

echo "Lancement du build frontend..."
if ! $NPM_CMD run build; then
    echo "Erreur : Le build frontend a échoué. L'ancien site reste en ligne."
    exit 1
fi

# Préparer le nouveau build sans interrompre la version en ligne
cd "$dossierRacine"
dossierDistFrontend="$dossierRacine/frontend/dist/site-safesecformation"

if [ ! -f "$dossierDistFrontend/index.html" ]; then
    echo "Erreur : Aucun build exploitable trouvé. L'ancien site reste en ligne."
    exit 1
fi

echo "Préparation du build dans $dossierDistTemp"
rm -rf "$dossierDistTemp"
cp -r "$dossierDistFrontend" "$dossierDistTemp"

# Le remplacement n'a lieu qu'une fois le nouveau build entièrement prêt.
echo "Mise en ligne du nouveau build..."
rm -rf "$dossierDistRacine"
mv "$dossierDistTemp" "$dossierDistRacine"

# Effacement des logs PM2 de la version précédente
echo "Effacement des logs PM2 de '$nomApplication'..."
$PM2_CMD flush "$nomApplication" || true

# Lancement/rechargement sans interruption avec PM2
echo "Démarrage ou rechargement de l'application '$nomApplication' via PM2..."
$PM2_CMD startOrReload ecosystem_production.config.js --only "$nomApplication"

if $PM2_CMD pid "$nomApplication" | grep -Eq '^[1-9][0-9]*$'; then
    echo "Application '$nomApplication' active après startOrReload."
else
    echo "Erreur : L'application '$nomApplication' n'a pas pu être lancée."
    exit 1
fi

echo "======== Déploiement Safesec Formation terminé avec succès ========"
