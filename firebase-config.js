/* Which Firebase project keeps the accounts and the recipes. These values are public by design: every visitor's browser needs them.
   What protects the data are the rules in firestore.rules and the list of allowed addresses in the Firebase console. */
window.FIREBASE = { apiKey: '', authDomain: 'foodcompliance.firebaseapp.com', projectId: 'foodcompliance', appId: '' };
