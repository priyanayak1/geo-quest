// The app's name lives in .env (VITE_APP_NAME), so a rename is a one-line change.
// See CONTRIBUTING.md → "Renaming the app" for the other spots (manifest, repo name).
export const APP = {
  name: import.meta.env.VITE_APP_NAME || 'GeoQuest',
  repo: 'priyanayak1/geo-quest',
};
