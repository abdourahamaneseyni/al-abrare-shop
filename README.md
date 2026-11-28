# Al Abrare Shop

Logiciel de gestion de l'atelier de couture **Al Abrare Shop** : clients, mesures, commandes et paiements.

C'est une application web installable (PWA) : elle s'installe sur PC (Chrome, Edge) et sur téléphone (Android, iPhone) et fonctionne sans internet. Les données restent sur l'appareil ; pensez à faire des sauvegardes depuis **Réglages**.

## Fonctions (version 0.2)

- **Clients** : nom, téléphone, adresse, 13 mesures, notes, appel et WhatsApp en un clic, recherche
- **Commandes** : modèle, tissu, prix, avance, paiements successifs, reste à payer, date de livraison, statut (En cours, Prêt, Livré), filtres
- **Accueil** : nombre de clients et de commandes, reste à encaisser, prochaines livraisons et retards
- **Réglages** : sauvegarde et restauration des données (fichier .json)

À venir : caisse et dépenses, bilan du mois, reçus.

## Mise en ligne

L'application est faite de fichiers statiques, sans serveur. Pour la publier gratuitement avec GitHub Pages :
**Settings → Pages → Branch : `main` / `(root)` → Save**. L'adresse sera `https://<compte>.github.io/al-abrare-shop/`.

## Tester en local

```
python3 -m http.server 8000
```
puis ouvrir http://localhost:8000

## Logo et couleurs

- Logo : déposer le fichier dans `icons/` puis renseigner `logo` dans `js/config.js`.
- Couleurs de marque : variables `--brand-*` et `--gold` en haut de `css/style.css`.

## Crédits

Polices Fraunces et Manrope (licence SIL OFL), icônes Lucide (licence ISC).
