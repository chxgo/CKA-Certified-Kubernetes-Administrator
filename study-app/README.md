# CKA Field Guide

A browser-based companion to the repository's labs, reference material, and mock exams. Run `kubectl` in your own disposable practice environment; the guide never connects to a cluster.

## Run locally

From `study-app/`, use Node.js 22 or later and Python 3:

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:4173`. Restart the dev command after editing source content. For a static deployment, run `npm run build` and serve `study-app/dist/` over HTTP. Hash routes work under a subdirectory without server rewrites.

## Content and data

- Edit the original Markdown and YAML in the repository, then rebuild. The build discovers numbered lab directories and reads catalog labels from `exercises/README.md`. Lab requirements and test records come from each lab's own README.
- The cluster architecture diagram, its component notes, and the "Follow a Deployment" steps don't come from repository Markdown. Edit them in `src/architecture.mjs`.
- Lab progress, the last opened lab, and one attempt per mock exam are stored in this browser on this origin. They aren't synced. A new attempt replaces the previous one.
- Mock solutions are hidden by the UI during an attempt. This is self-study: the solutions ship with the static site and are also in the public repository. The app does not auto-grade, provision mock scenarios, or verify learner commands.

## Contributing

- The UI uses Kubernetes blue (`#326CE5`) for primary actions, navy for the sidebar and hero, and pale blue for selected items. Update shared colors in `src/styles.css` and keep the browser theme color in `src/index.html` aligned with the sidebar. Check text and keyboard-focus contrast on light and dark surfaces.
- Run `npm run build` and `npm test` from `study-app/` to verify static output, content integration, and study-state behavior.
