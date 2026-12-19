# PropVerify | Private JBJ evaluation

Keep this source package private. Do not send it to the prospect. It contains a server-only verifier and session signing key, the sample files and the React application. Only send the hosted link and share the agreed password separately. Anyone who receives the password can sign in. For identity-based access, configure Vercel Authentication for approved accounts before sharing.

## Deploy
1. Extract the ZIP. Import the whole folder, including middleware.js, auth.js and private-config.js, as a separate private Vercel project using Other. Keep vercel.json settings. Do not publish dist or prebuilt by itself. The build stages the compiled app and installs the routing middleware helper from npm. No key entry is needed for this package.
2. For production, set JBJ_SESSION_SECRET to a fresh private random value in Vercel, then redeploy. Enable rate limiting for POST /enter in the hosting firewall. No distributed rate limiter is bundled. Do not use this demo for confidential or real client data.
3. In a private browser window, check that / shows the access form and that /main.js and /cases/08/Ad.mp4 return 401 before login. Enter the password, click Check both assets and verify that the six frames and two reports load. Test logout and reopen the protected URLs. Do not share if these checks fail. This archive does not change or secure earlier deployments or offline copies. Disable any old public evaluation links separately.

Upload the contents of folders 01 through 05 in five separate commits to the same private repository root. Do not upload the folders themselves. After all 59 files are present, import into Vercel. The build verifies each bundle and restores the client assets. Keep the original full source package separately for development.
