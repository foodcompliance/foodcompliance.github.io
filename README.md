# Food Compliance and Regulatory

**[Open the website](https://vidgenrv1-commits.github.io/food-compliance/)**

- **Label maker:** type a raw material, pick it from the suggestions and enter its % or weight. The nutrition facts table is worked out for India (FSSAI), the EU, the USA (FDA), Australia and New Zealand, and the Middle East, and can be saved as PNG or SVG.
- **Label photo check:** add photos of a pack and get a list of what is missing or wrong against the FSSAI labelling rules, what to print instead, and the regulation behind each point. Claude reads the photos with the visitor's own API key. Without a key the same rules can be gone through as a checklist, with the figures typed in by hand.
- **Rules and data:** the regulations, the sources and how the figures are worked out.

Recipes are saved in the visitor's own browser and are not sent anywhere.

## The photo check and API keys

- There is no API key in this repository or on the website, and none may be added: everybody could read and use it.
- Each visitor enters their own key from the [Claude Console](https://platform.claude.com/keys/api-keys). It stays in their browser, until the tab is closed or, if they choose so, until they remove it.
- The photos, the questions and the key go straight from the browser to `api.anthropic.com`. A rule in `index.html` (Content-Security-Policy) lets the page's code connect to no other address.
- Each check is charged to the visitor's key. The model is set in `reader.js` (`claude-opus-5-6`). If it declines a question, Anthropic lets another Claude model answer.
- `vendor/claude-sdk.js` is [Anthropic's official package](https://github.com/anthropics/anthropic-sdk-typescript), unchanged and put into one file. Its first lines say how, and the licences are next to it.
- When the inline script in `index.html` is changed, its `sha256` value in the Content-Security-Policy has to be changed too.

## Data

Raw materials: [USDA FoodData Central](https://fdc.nal.usda.gov/), public domain.

## Limits

The figures and the photo check are an aid. They do not replace a lab report or advice on food law. Claude can misread small or blurred print, so compare every point with the pack. The FSSAI rules were read on 30 December 2026.

## How it is served

Plain HTML, CSS and JavaScript without a build step. GitHub Pages serves this folder as it is, so a change pushed to `main` is on the website after a minute or two.
