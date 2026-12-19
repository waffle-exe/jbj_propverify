# JBJ evaluation
Set JBJ_PASSWORD (new private password of at least 12 characters) and JBJ_SESSION_SECRET (fresh random key, 32 characters minimum) as server environment variables on Vercel before deployment. Missing settings block access. Use openssl rand -hex 32 for the key. Never commit these values. Keep the repo private, retire older public deployments and restrict previous previews. The shared password does not identify visitors.

The project uses npm run build to stage ordinary files into dist. Keep middleware.js at the root. Never host dist alone. For local testing export the same two environment variables, run npm test and npm run dev. Open https://127.0.0.1:4991 with its local self-signed certificate. Run PV_TEST_PASSWORD="$JBJ_PASSWORD" node auth.test.mjs to test sign in.

Gallery reviews use saved OCR and PDF extraction data in src/extractions.json. Comparison, corrections and reporting run in the browser. Analyze originals live downloads originals and runs extraction. Manual uploads always use live analysis. Use only fictional files. Video review samples visible text, excluding audio. Recheck all footage manually.

For UI edits install the build dependencies in dev-package.json, run node build.mjs and copy dist/main.js and dist/index.html to prebuilt. The demo data is tied to the included campaigns. Regenerate all saved extractions and frame snapshots before replacing any example. The LaTeX engine loads only on first PDF export.
