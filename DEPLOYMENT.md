# Deploying the preview

`npm run build` creates plain static files in `apps/preview/dist`. Any static host works. No server, database or keys are needed.

**HTTPS is required**, or browsers will not allow the webcam.

## Vercel

Import the repository. [vercel.json](vercel.json) already sets the build command, output folder and a "do not index" header.
To keep the link private, turn on Deployment Protection in the project settings.

## Any other host

1. Run `npm ci && npm run build`. The build needs internet access once, to download the tracking model.
2. Upload the contents of `apps/preview/dist` to the root of an HTTPS site.
3. Check that `.wasm` files are served as `application/wasm`.

To serve from a subfolder, build with `npm run build -w apps/preview -- --base=/your-folder/`.

## Check after deploying

- The menu appears with no errors in the browser console.
- The webcam opens under **Try Camera Controls**.
- **Explore the Real Ride** opens the tour in a new tab.

The `Dockerfile` is for the earlier multiplayer build. See [its notes](docs/multiplayer-build/DEPLOYMENT.md).
