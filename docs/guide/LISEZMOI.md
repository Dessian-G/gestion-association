# Guide d'utilisation (PDF)

Source du guide remis au président et au bureau (`Guide application ADEG.pdf`, sur le Bureau).

Régénérer le PDF après modification de `guide.html` :

```bash
node docs/guide/pdf.mjs "C:/chemin/vers/docs/guide/guide.html" "C:/chemin/vers/Guide application ADEG.pdf"
```

Refaire les captures (émulateurs uniquement, jamais la vraie base) : lancer les émulateurs et
`VITE_USE_EMULATORS=1 npx vite --port 5199`, puis `npm run test:e2e`, `node docs/guide/seed.mjs`
et `node docs/guide/shots.mjs`. Les données d'exemple (Fatou, Ibrahim, Marie, Yao Guiro) sont fictives.
