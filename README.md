# Food Compliance and Regulatory

**[Open the website](https://foodcompliance.github.io/)**

- **Label maker:** type a raw material, pick it from the suggestions and enter its % or weight. The nutrition facts table is worked out for India (FSSAI), the EU, the USA (FDA), Australia and New Zealand, and the Middle East, and can be saved as PNG or SVG.
- **Label photo check:** add photos of a pack and get a list of what is missing or wrong against the FSSAI labelling rules, what to print instead, and the regulation behind each point. An AI model reads the photos, free of charge for the visitor and with a few checks a day. The same rules can also be gone through as a checklist, with the figures typed in by hand.
- **Rules and data:** the regulations, the sources and how the figures are worked out.

Visitors sign up with Google or with an e-mail address and a password. With a password, the site opens only after they have opened the link in the confirmation mail. Their recipes and their own raw materials are saved in their account, and they can open them on any device.

## Accounts and the database

- [Firebase](https://firebase.google.com/), a service of Google, looks after the logins (Firebase Authentication) and the recipes (Cloud Firestore, in Mumbai). Only the photo check has a server of its own, see below.
- `firestore.rules` lets every user read and write only `users/<their id>/saved/…`, and only with a confirmed e-mail address. The photo check asks for the same. **The rules in this file are not put in place by a push.** After a change, paste them into the Firebase console under Firestore Database, Rules, and press Publish.
- `firebase-config.js` names the project. Its values are public by design. No service account key and no password may ever be put into this repository.
- `account.js` is the login screen and the account window (log out, new password, delete the account with all its data). `app.js` saves through it and knows nothing about Firebase.
- A new web address of the site has to be added in the Firebase console under Authentication, Settings, Authorised domains, and a new Firebase project also in the Content-Security-Policy in `index.html` (`frame-src`).
- `vendor/firebase.js` is [Google's official package](https://github.com/firebase/firebase-js-sdk), unchanged and put into one file from `tools/firebase-entry.js`:
  `npm i firebase@13.5.1 esbuild@0.28.2` and `npx esbuild tools/firebase-entry.js --bundle --minify --format=iife --target=es2022 --legal-comments=none --outfile=vendor/firebase.js`

## The photo check and its server

- There is no API key in this repository or on the website, and none may be added: everybody could read and use it. The key is only on the server.
- `reader.js` sends the photos and the question to `/label-check/` on the Ghee server, with a note from the login that says who is asking. `server/label-check.py` checks that note, counts the questions and passes them on to [OpenRouter](https://openrouter.ai/). Google's model Gemma 4 reads the photos. Neither photos nor questions nor answers are stored or logged on the server.
- **Limits a day:** 3 checks for each visitor and 30 questions for the whole site. Up to about four photos are one question, more photos need two or three. The day starts at 5:30 in the morning, Indian time. OpenRouter allows 50 free questions a day in all, and the rest is left for the Ghee chat.
- The free model is shared with everybody who uses it. When it is full, the server waits and asks again for about four minutes. A check without an answer does not count.
- **Putting a change on the server:** copy the folder `server` to it and run `bash install.sh` there. The script takes the key from `~/ghee.env` without showing it, and leaves Ghee alone. `bash install.sh remove` takes the photo check away again. Messages of the program: `journalctl -u label-check`.
- **Settings** go into `/etc/label-check/settings`, one per line, such as `DAY_SITE=300`, followed by `sudo systemctl restart label-check`. Models that cost money are refused unless `PAID=yes` is set as well.
- **The address of the server** is in `reader.js` and in the Content-Security-Policy in `index.html`. It changes when the server at AWS is stopped and started again, and then has to be changed in both places. A restart alone does not change it.

## Changing the site

- After every change run `node tools/stamp.mjs`, before the commit. It puts a fingerprint behind the address of each file. Without it a browser can show the new page with files it kept from the last visit.
- When the inline script in `index.html` is changed, its `sha256` value in the Content-Security-Policy has to be changed too.

## Data

Raw materials: [USDA FoodData Central](https://fdc.nal.usda.gov/), public domain.

## Limits

The figures and the photo check are an aid. They do not replace a lab report or advice on food law. The AI can misread small or blurred print, so compare every point with the pack. The FSSAI rules were read on 30 December 2026.

## How it is served

Plain HTML, CSS and JavaScript without a build step. GitHub Pages serves this folder as it is, so a change pushed to `main` is on the website after a minute or two.
