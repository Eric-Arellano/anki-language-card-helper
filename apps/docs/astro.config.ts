// The learner site: what the app is and how to use it, for a classmate who isn't an engineer.
// Developers read the README instead. Starlight is changed here and in `src/styles/`. A component
// of ours may add to one of Starlight's, as `Footer.astro` does, but never replaces one, because a
// replacement is the part a Starlight upgrade breaks.
// *Rejected: Docusaurus, because its tree is the heaviest and its built-in search is Algolia's, a
// third-party service; VitePress, because Steps and Tabs would be Vue components of ours; a
// SvelteKit site of our own, because a phone's menu, a table of contents that follows the scroll
// and search are what a docs framework already gets right.*
import { fileURLToPath } from 'node:url';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

const REPO = 'https://github.com/Eric-Arellano/anki-language-card-helper';
// GitHub Pages serves the repo's site under its name. Renaming the repo moves every URL, with no
// redirect from GitHub, so it keeps its name once a released add-on links here.
// *Rejected: a domain of our own, because if it lapsed, every installed add-on would link to whoever
// bought it.*
const BASE = '/anki-language-card-helper';

export default defineConfig({
  site: 'https://eric-arellano.github.io',
  // A page links to another relatively, as `../studying/`, since Starlight adds this base to its own
  // links but not to those in a page.
  base: BASE,
  // Each language's pages sit under its code. A page that moves leaves a redirect here, since a
  // published URL never goes away. Astro doesn't add the base to a redirect's destination.
  redirects: {
    '/': `${BASE}/he/`,
    '/he/voice/': `${BASE}/he/recordings/`,
  },
  // The root's `_site/` is the whole Pages site, which the listening feed joins at `/listening/`.
  outDir: fileURLToPath(new URL('../../_site/', import.meta.url)),
  // Its menu fetches from astro.build, and the site reaches no host but its own.
  devToolbar: { enabled: false },
  integrations: [
    starlight({
      title: 'Hebrew Card Helper',
      description: 'Flashcards made for Hebrew, and a card helper that fills them in for you.',
      favicon: '/favicon.svg',
      social: [{ icon: 'github', label: 'GitHub', href: REPO }],
      // Listed by hand, in an order the previous and next links at each page's foot follow too. The first
      // two pages are for a visitor deciding whether to use the card helper. “Start here” is what every
      // learner needs, in the order they need it, and each group after it is a task.
      sidebar: [
        { label: 'What it is', link: '/he/' },
        { label: 'How the cards work', link: '/he/cards/' },
        {
          label: 'Start here',
          items: [
            { label: 'Install Anki and the card helper', link: '/he/get-started/' },
            { label: 'Add a word', link: '/he/adding-words/' },
            { label: 'Type in Hebrew', link: '/he/keyboard/' },
            { label: 'Study each day', link: '/he/studying/' },
          ],
        },
        {
          label: 'Make better cards',
          items: [
            { label: 'Add pictures, examples, and more', link: '/he/better-cards/' },
            { label: 'Hear your words', link: '/he/recordings/' },
            { label: 'Get help from Claude', link: '/he/claude/' },
          ],
        },
        {
          label: 'Study your way',
          items: [
            { label: 'Choose your cards and study time', link: '/he/study-settings/' },
            { label: 'Study on your phone', link: '/he/phone/' },
            { label: 'Share your deck', link: '/he/sharing/' },
          ],
        },
        {
          label: 'Help',
          items: [
            { label: 'Fix a problem', link: '/he/help/' },
            { label: 'Your privacy', link: '/he/privacy/' },
          ],
        },
      ],
      customCss: ['./src/styles/theme.css'],
      components: { Footer: './src/components/Footer.astro' },
    }),
  ],
});
