// Every URL the site has published, under its base path, with '' for the front page. Released add-ons
// and links learners share lead to these, so a path is added here and never removed. A page that
// moves leaves a redirect in `astro.config.ts`.
export const PUBLISHED_PATHS: readonly string[] = [
  '',
  'he/',
  'he/adding-words/',
  'he/better-cards/',
  'he/cards/',
  'he/claude/',
  'he/get-started/',
  'he/help/',
  'he/keyboard/',
  'he/phone/',
  'he/privacy/',
  'he/recordings/',
  'he/sharing/',
  'he/study-settings/',
  'he/studying/',
  'he/voice/',
];
