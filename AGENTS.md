# Repository instructions

## Git remotes

- Fetch upstream changes from `origin` (`theplatformlab/CKA-Certified-Kubernetes-Administrator`). Push to `fork` (`https://github.com/chxgo/CKA-Certified-Kubernetes-Administrator.git`) with `git push fork HEAD`. Do not push to `origin`.
- If `fork` is missing, add it with `git remote add fork https://github.com/chxgo/CKA-Certified-Kubernetes-Administrator.git`. Set `git config --local remote.pushDefault fork` to make plain `git push` use the fork in this checkout.

## Editing labs

- Choose the next lab number from the numbered directories and update `exercises/README.md` and the root README’s exercise badge and tree.
- Test lab commands on Kubernetes v1.35; `scripts/init-cluster.sh` defaults to v1.35.1. The exam version listed in the README is a separate target.
- Write original CKA scenarios and label supplemental implementation practice in the exercise index. Follow `CONTRIBUTING.md` for voice and the `k`, `$do`, and `$now` shortcuts.

## Set up the study app on a new machine

1. Check the source checkout with `git status --short` and `git log -1 --oneline`. Only commits pushed to the fork's `main` branch come across in the steps below. Flag any missing work before relying on the clone.
2. On the new machine, verify Git, Node.js 22+, npm, and Python 3 with `git --version`, `node --version`, `npm --version`, and `python3 --version`. The app runs without a Kubernetes cluster.
3. Clone the full repository for its Markdown and YAML inputs. For a fresh checkout, run:

   ```sh
   git clone --origin fork --branch main https://github.com/chxgo/CKA-Certified-Kubernetes-Administrator.git
   cd CKA-Certified-Kubernetes-Administrator
   git remote add origin https://github.com/theplatformlab/CKA-Certified-Kubernetes-Administrator.git
   git config --local remote.pushDefault fork
   git remote -v
   git branch -vv
   ```

4. Confirm `origin` is `theplatformlab`, `fork` is `chxgo`, and `main` tracks `fork/main`. Compare the checked-out commit with the intended source commit.
5. Run `cd study-app`, `npm ci`, then `npm run dev`. Open `http://127.0.0.1:4173` and verify a lab loads from the catalog. Stop with `Ctrl+C`; restart with `npm run dev` after source or content changes.
6. Explain that lab progress, the last opened lab, and mock attempts are local to the browser profile and URL origin. They don't sync through Git. Keep the [README walkthrough](README.md#set-up-the-study-app-on-a-new-machine) in sync with these steps.

## Editing the study app

- Edit the source in `study-app/src/` and the original repository Markdown or YAML. The build discovers numbered labs and uses `exercises/README.md` for catalog labels. Keep generated `study-app/dist/` out of commits.
- Keep the Kubernetes blue palette in `study-app/src/styles.css`. Reuse its color variables for the hero illustration, keep the `theme-color` in `study-app/src/index.html` aligned with the sidebar, and check text and keyboard-focus contrast on light and dark surfaces.
- Use Node.js 22 or later. In `study-app/`, run `npm ci` when installing dependencies and run `npm run build` and `npm test` before pushing app changes or changes to the content it reads.

## Verification

- Run `bash scripts/validate-local.sh` before pushing. It requires Python 3 with PyYAML and parses standalone `*.yaml` under `skeletons/` and `exercises/`, skipping Markdown code blocks. Local `yamllint` failures are advisory; CI enforces lint on `skeletons/` and does not run `kubectl`.
- For one changed lab, follow `EXERCISE-TESTING.md`: run setup, confirm the Verify commands distinguish the initial state from the requested result, then check cleanup removes only exercise-owned resources. Under `## Lab Requirements`, list cluster, components, and access. Keep `Test record: Not tested` until an actual run; then record the date, Kubernetes version, cluster type, and result.
- For a single-node test, choose an unused name, e.g. `CLUSTER_NAME=cka-check-01 bash scripts/init-cluster.sh`. The script switches kubectl context; confirm `kubectl config current-context` shows `kind-cka-check-01` for that example. Use disposable kubeadm VMs for node failures, control-plane changes, or multi-node networking.
- `scripts/validate-exercise-structure.sh` uses a single-document YAML loader and can reject valid multi-document skeletons. Check their syntax with `bash scripts/validate-local.sh` before changing them.
