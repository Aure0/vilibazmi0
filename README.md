# Cinémathèque Vilibazmio

Catalogue cinéphile éditorial 100 % statique des archives Archive.org, enrichi par TMDB (FR/EN) avec recherche multicritères et inspection technique complète des fichiers.

## Déploiement sur GitHub Pages (sans erreur)

Le site est compilé automatiquement par le workflow `.github/workflows/deploy-pages.yml`.

1. Ouvrez **Settings → Pages** dans votre dépôt GitHub.
2. Sous **Build and deployment → Source**, sélectionnez **GitHub Actions** (et **non** *Deploy from a branch*, sinon GitHub publie les fichiers sources non compilés et affiche une page blanche).
3. Poussez sur la branche `main` ou relancez manuellement le workflow **Deploy Cinémathèque Vilibazmio to GitHub Pages** depuis l’onglet **Actions**.

## Cache TMDB 100 % autonome (auto-hébergé)

Pour que tous les visiteurs profitent des affiches, synopsis, notes et distributions sans saisir de clé API :

- **Option 1 (depuis le navigateur)** : ouvrez **TMDB & Données**, saisissez votre clé TMDB, lancez l’enrichissement puis cliquez sur **Exporter tmdb-cache.json** et remplacez `public/tmdb-cache.json` dans le dépôt.
- **Option 2 (en ligne de commande)** :
  ```bash
  TMDB_API_KEY="votre_cle_tmdb" npm run sync-tmdb
  ```
- Poussez `public/tmdb-cache.json` sur GitHub : GitHub Actions reconstruira et publiera automatiquement le catalogue enrichi.

## Développement local

```bash
npm install
npm run dev
npm run build
```
