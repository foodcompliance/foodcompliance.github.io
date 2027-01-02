# Food Compliance and Regulatory

**[Open the website](https://foodcompliance.github.io/)**

- **Label maker:** type a raw material, pick it from the suggestions and enter its % or weight. The nutrition facts table is worked out for India (FSSAI), the EU, the USA (FDA), Australia and New Zealand, and the Middle East, and can be saved as PNG or SVG.
- **Label photo check:** add photos of a pack and get a list of what is missing or wrong against the FSSAI labelling rules, what to print instead, and the regulation behind each point. Claude reads the photos with the visitor's own API key. Without a key the same rules can be gone through as a checklist, with the figures typed in by hand.
- **Rules and data:** the regulations, the sources and how the figures are worked out.

Visitors sign up with Google or with an e-mail address and a password. Their recipes and their own raw materials are saved in their account, and they can open them on any device.

## Accounts and the database

- [Firebase](https://firebase.google.com/), a service of Google, looks after the logins (Firebase Authentication) and the recipes (Cloud Firestore, in Mumbai). The site itself has no server.
- `firestore.rules` lets every user read and write only `users/<their id>/saved/…`. **The rules in this file are not put in place by a push.** After a change, paste them into the Firebase console under Firestore Database, Rules, and press Publish.
- `firebase-config.js` names the project. Its values are public by design. No service account key and no password may ever be put into this repository.
- `account.js` is the login screen and the account window (log out, new password, delete the account with all its data). `app.js` saves through it and knows nothing about Firebase.
- A new web address of the site has to be added in the Firebase console under Authentication, Settings, Authorised domains, and a new Firebase project also in the Content-Security-Policy in `index.html` (`frame-src`).
- `vendor/firebase.js` is [Google's official package](https://github.com/firebase/firebase-js-sdk), unchanged and put into one file from `tools/firebase-entry.js`:
  `npm i firebase@13.5.1 esbuild@0.28.2` and `npx esbuild tools/firebase-entry.js --bundle --minify --format=iife --target=es2022 --legal-comments=none --outfile=vendor/firebase.js`

## The photo check and API keys

- There is no API key in this repository or on the website, and none may be added: everybody could read and use it.
- Each visitor enters their own key from the [Claude Console](https://platform.claude.com/keys/api-keys). It stays in their browser, until the tab is closed or, if they choose so, until they remove it.
- The photos, the questions and the key go straight from the browser to `api.anthropic.com`. A rule in `index.html` (Content-Security-Policy) lets the page's code connect only to Anthropic and to the Firebase addresses of Google.
- Each check is charged to the visitor's key. The model is set in `reader.js` (`claude-opus-5-6`). If it declines a question, Anthropic lets another Claude model answer.
- `vendor/claude-sdk.js` is [Anthropic's official package](https://github.com/anthropics/anthropic-sdk-typescript), unchanged and put into one file. Its first lines say how, and the licences are next to it.
- After every change run `node tools/stamp.mjs`, before the commit. It puts a fingerprint behind the address of each file. Without it a browser can show the new page with files it kept from the last visit.
- When the inline script in `index.html` is changed, its `sha256` value in the Content-Security-Policy has to be changed too.

## Data

Raw materials: [USDA FoodData Central](https://fdc.nal.usda.gov/), public domain.

## Limits

The figures and the photo check are an aid. They do not replace a lab report or advice on food law. Claude can misread small or blurred print, so compare every point with the pack. The FSSAI rules were read on 30 December 2026.

## How it is served

Plain HTML, CSS and JavaScript without a build step. GitHub Pages serves this folder as it is, so a change pushed to `main` is on the website after a minute or two.
