# Repository instructions

CKA study guide: Markdown labs, YAML skeletons, mock exams, Bash helpers, and a static browser app in `study-app/` built from the repo's own Markdown and YAML. Nothing here is a deployable service.

## Git remotes

- Fetch upstream changes from `origin` (`theplatformlab/CKA-Certified-Kubernetes-Administrator`). Push to `fork` (`https://github.com/chxgo/CKA-Certified-Kubernetes-Administrator.git`) with `git push fork HEAD`. Do not push to `origin`.
- If `fork` is missing, add it with `git remote add fork https://github.com/chxgo/CKA-Certified-Kubernetes-Administrator.git`. Set `git config --local remote.pushDefault fork` to make plain `git push` use the fork in this checkout.

## Verification

- `bash scripts/validate-local.sh` parses every `*.yaml` under `skeletons/` and `exercises/` with PyYAML. It does not check Markdown. If PyYAML is missing, every file reports FAIL, so install it first with `python3 -m pip install pyyaml`. yamllint is optional here and advisory.
- CI (`.github/workflows/validate.yml`) runs only when YAML paths change. It runs yamllint on `skeletons/`, then a PyYAML parse step that is named "kubectl dry-run" but never calls kubectl. CI does not build or test `study-app/`.
- Study app: run from a full checkout, because `build.mjs` reads `../exercises`, `../mock-exams`, and `../README.md`. Copying only `study-app/` fails. Then run `cd study-app && npm install && npm run build && npm test`.
- `npm ci` works when `package-lock.json` matches `package.json`. If it reports `EUSAGE` for missing packages, the lockfile is out of sync. Run `npm install`, review the lockfile diff, and commit a lockfile change only as its own deliberate change.
- `scripts/validate-exercise-structure.sh` and `scripts/lint-quality.sh` are not run by CI. The structure script's YAML check uses a single-document loader and can reject valid multi-document skeletons.
- Changing a lab or skeleton needs the clean-cluster checklist in `EXERCISE-TESTING.md`. YAML lint and a successful `kubectl apply` don't prove that setup, verification, and cleanup work.

## Editing labs

- New lab number: one more than the highest numbered directory (34 at the time of writing).
- Update these when adding or renaming a lab:
  - `exercises/README.md` catalog row, in the exact format `| 35 | [Title](35-name/) | Domain | Difficulty | 15 min |`. The build parses it with a regex and silently drops that lab's domain, difficulty, and time if the format differs.
  - `exercises/README.md` domain weight table. Its domain names must match the root README's syllabus headings, or the build throws.
  - Root `README.md`: the exercise badge (line 7, `Exercises-34`), the "34 hands-on labs" comment in the repo tree, and the tree entries.
- Each lab README needs `# Exercise NN — Title`, `## Tasks` or `## Objectives`, `## Verify`, and `## Lab Requirements` with `Cluster:`, `Components:`, `Access:`, and `Test record:` lines.
- The `Cluster:` text sets the catalog's environment label. Text matching `multi-node`, `kubeadm`, `virtual machine`, or `VM` is labeled kubeadm. Text matching `kind`, `minikube`, or `single-node` is labeled local. Keep the wording so it matches.
- `Test record:` stays `Not tested` until a real run. Then record the date, Kubernetes version, cluster type, and result.
- Supplemental labs are marked in the title or as domain `Supplemental`. The app detects them from either.
- Troubleshooting labs (11, 29) are checked by `bash scripts/validate-troubleshooting.sh [NN]`. Those labs need a `## Conventions` block.
- Mock exams are `mock-exams/MOCK-EXAM-NN.md` plus `MOCK-EXAM-NN-SOLUTIONS.md`. The build fails if the pair is missing a `Duration: … (N minutes)` line, a `Solution N:` for each `Question N:`, or the same numbering.
- `study-app/study.test.mjs` asserts specific lab details, such as lab 11 being kubeadm, lab 33 being local, and lab 31 being supplemental. Check the tests after changing those labs.
- Style and content rules are in `CONTRIBUTING.md`: first person, no emojis, no AI filler, use the `k`, `$do`, and `$now` shortcuts, and never include real exam questions. Do not add CKAD or CKS content. Commit prefixes are `fix:`, `feat:`, `docs:`, and `chore:`.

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

## Study app

- Source lives in `study-app/src/` (`index.html`, `app.mjs`, `architecture.mjs`, `state.mjs`, `styles.css`). `build.mjs` copies those into `study-app/dist/` and generates `dist/content.mjs` from the repo content. `dist/` is gitignored.
- `npm run dev` builds once and serves `dist/` at `http://127.0.0.1:4173`. Restart it after content edits.
- Node 22 or later is required (`engines` in `package.json`).
- Colors come from the `:root` variables in `src/styles.css`. Keep the `theme-color` in `src/index.html` (`#102449`) aligned with the sidebar navy. Reuse the variables for the hero illustration, and check text and keyboard-focus contrast on light and dark surfaces.

## Manual cluster practice

- Create a disposable kind cluster with `CLUSTER_NAME=cka-check-01 bash scripts/init-cluster.sh`. It defaults to Kubernetes `v1.35.1` (override with `KUBE_VERSION`) and switches kubectl to `kind-<name>`.
- `--recreate` deletes the named cluster first. Use it only on a cluster you created for testing.
- Confirm `kubectl config current-context` before applying anything. Both kind and Minikube switch the current context.
- Clean up with `kind delete cluster --name <name>` or `minikube delete -p <profile>`.
- Labs that involve node drains, kubeadm, kubelet or control-plane failures, CNI, or etcd (for example 08, 09, 11, 26 to 29) need a disposable multi-VM kubeadm lab. kind and Minikube don't reproduce those conditions.
- `scripts/exam-setup.sh` defines the aliases. Sourcing it also appends to `~/.vimrc` every time it runs, so source it interactively, not from scripts or repeated tests.
