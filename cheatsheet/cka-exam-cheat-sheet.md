# CKA Exam Cheat Sheet

2026-12-12 · Santi

<details>
<summary>Table of contents</summary>

- [Exam Shell & Per-Host Startup](#exam-shell--per-host-startup)
  - [Per-host startup checklist](#per-host-startup-checklist)
  - [Practice like the exam on my Mac](#practice-like-the-exam-on-my-mac)
- [Exam setup and environment](#exam-setup-and-environment)
  - [First 60 seconds in the exam terminal](#first-60-seconds-in-the-exam-terminal)
  - [vim that won't wreck your YAML](#vim-that-wont-wreck-your-yaml)
  - [Context, namespace and node hopping](#context-namespace-and-node-hopping)
- [Imperative power moves](#imperative-power-moves)
  - [Pods](#pods)
  - [Deployments](#deployments)
  - [Services: expose vs create service](#services-expose-vs-create-service)
  - [Everything else you can create imperatively](#everything-else-you-can-create-imperatively)
  - [Edit, label, patch, replace](#edit-label-patch-replace)
  - [Find any field fast: kubectl explain](#find-any-field-fast-kubectl-explain)
  - [Output tricks graders love](#output-tricks-graders-love)
- [Workloads and scheduling (15%)](#workloads-and-scheduling-15)
  - [Rolling updates and rollbacks](#rolling-updates-and-rollbacks)
  - [ConfigMaps and Secrets in pods](#configmaps-and-secrets-in-pods)
  - [Autoscaling (HPA)](#autoscaling-hpa)
  - [Requests, limits, LimitRange, ResourceQuota](#requests-limits-limitrange-resourcequota)
  - [Steering pods onto nodes](#steering-pods-onto-nodes)
  - [Self-healing: probes](#self-healing-probes)
  - [DaemonSets, static pods, Jobs, init and sidecar containers](#daemonsets-static-pods-jobs-init-and-sidecar-containers)
- [Cluster architecture, installation and configuration (25%)](#cluster-architecture-installation-and-configuration-25)
  - [RBAC](#rbac)
  - [Users, certificates and kubeconfig](#users-certificates-and-kubeconfig)
  - [Prepare a node and bootstrap with kubeadm](#prepare-a-node-and-bootstrap-with-kubeadm)
  - [Cluster upgrade with kubeadm (one minor at a time)](#cluster-upgrade-with-kubeadm-one-minor-at-a-time)
  - [etcd backup and restore](#etcd-backup-and-restore)
  - [Helm](#helm)
  - [Kustomize](#kustomize)
  - [CRDs, operators and extension interfaces](#crds-operators-and-extension-interfaces)
- [Services and networking (20%)](#services-and-networking-20)
  - [Service types and ports](#service-types-and-ports)
  - [DNS and CoreDNS](#dns-and-coredns)
  - [NetworkPolicy](#networkpolicy)
  - [Ingress](#ingress)
  - [Gateway API (the Ingress successor, now in the curriculum)](#gateway-api-the-ingress-successor-now-in-the-curriculum)
  - [Where the cluster CIDRs live](#where-the-cluster-cidrs-live)
- [Storage (10%)](#storage-10)
  - [PV → PVC → Pod](#pv--pvc--pod)
  - [StorageClass and dynamic provisioning](#storageclass-and-dynamic-provisioning)
  - [Access modes and reclaim policies](#access-modes-and-reclaim-policies)
  - [Storage gotchas](#storage-gotchas)
- [Troubleshooting (30%)](#troubleshooting-30)
  - [Application layer: describe → logs → exec](#application-layer-describe--logs--exec)
  - [Control plane components](#control-plane-components)
  - [Worker node NotReady](#worker-node-notready)
  - [Resource usage (metrics-server required)](#resource-usage-metrics-server-required)
- [Exam-day strategy](#exam-day-strategy)
- [References](#references)

</details>

## Exam Shell & Per-Host Startup

> **Exam environment:** The shell is Bash. The designated SSH hosts come with `kubectl` (including the `k` alias and Bash autocompletion), `yq`, `curl`, `wget`, and `man` with man pages.
>
> The `base` node does not have these tools. Do each task on the designated SSH host and do not reboot `base`. Use Ctrl+Alt+W instead of Ctrl+W in the exam terminal.
>
> Source: [Linux Foundation — Important Instructions: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad). Re-check this page the week before the exam; the environment gets updated.

### Per-host startup checklist

1. Switch to the context given in the question. Copy the exact command from the task. If you're on `base`, SSH in first and run the context command on the designated host.
2. SSH to the designated host if the task says to and you haven't already connected.
3. Type `k get po<TAB>` to check completion (press Tab after `po`). Only if completion doesn't work, run:

   ```bash
   source <(kubectl completion bash)
   ```

4. Set the helper variables. Re-run these exports after every SSH hop; each remote shell has its own environment.

   ```bash
   export do="--dry-run=client -o yaml"
   export now="--force --grace-period 0"
   ```

5. Put these settings in `~/.vimrc`, or type them live in Vim with a leading `:`.

   ```vim
   set ts=2 sw=2 et
   ```

6. Use `k` in the interactive shell and full `kubectl` in scripts. `$do` and `$now` work in your shell and in scripts launched from it once exported.

### Practice like the exam on my Mac

Start a Bash session from zsh with the `k` alias and completion already set up:

```bash
mkdir -p ~/bin && cat > ~/bin/cka-shell <<'EOF'
#!/usr/bin/env bash
cat > /tmp/cka-rc <<'RC'
source /opt/homebrew/etc/profile.d/bash_completion.sh
source <(kubectl completion bash)
alias k=kubectl
complete -o default -F __start_kubectl k
PS1='cka$ '
RC
exec /opt/homebrew/bin/bash --noprofile --rcfile /tmp/cka-rc
EOF
chmod +x ~/bin/cka-shell
```

Requires Homebrew Bash 4+ and `brew install bash-completion@2`; macOS system Bash is 3.2 and too old. Run `cka-shell` from zsh (`~/bin/cka-shell` if `~/bin` isn't on your `PATH`), then `exit` to return to zsh.

**Type from memory at exam start:** both `export` lines and `set ts=2 sw=2 et` in Vim.

## Exam setup and environment

The CKA is a 2-hour, online-proctored, hands-on exam currently based on Kubernetes v1.35 ([Linux Foundation](https://training.linuxfoundation.org/certification/certified-Kubernetes-administrator-cka/)); the passing score is 66%. The version moves to new Kubernetes minors a few weeks after release, so re-check the exam page close to your date. Every task names a context in its header: switch to it first, every single time.

| Domain | Weight | Section in this sheet |
| --- | --- | --- |
| Troubleshooting | 30% | Troubleshooting |
| Cluster Architecture, Installation and Configuration | 25% | Cluster architecture |
| Services and Networking | 20% | Services and networking |
| Workloads and Scheduling | 15% | Workloads and scheduling |
| Storage | 10% | Storage |

### First 60 seconds in the exam terminal

```bash
# Usually preconfigured in the exam terminal; check with: alias | grep k
alias k=kubectl
source <(kubectl completion bash)
complete -o default -F __start_kubectl k

# Template and fast-delete shortcuts
export do="--dry-run=client -o yaml"     # k run web --image=nginx $do > web.yaml
export now="--force --grace-period=0"    # k delete pod web $now
```

### vim that won't wreck your YAML

```bash
cat >> ~/.vimrc <<'EOF'
set expandtab tabstop=2 shiftwidth=2 autoindent number
EOF
```

- `:set paste` before pasting from the docs, `:set nopaste` after (stops the staircase indentation).
- Shift a block: `V` to select lines, then `>` or `<`. Undo: `u`. Jump to line 42: `42G`.
- Copy/paste in the exam remote desktop uses Ctrl+Shift+C / Ctrl+Shift+V.

### Context, namespace and node hopping

```bash
k config use-context <ctx>                      # copy it from the task header
k config get-contexts
k config set-context --current --namespace=dev  # change your default namespace
ssh node01                                      # some tasks run on a node
sudo -i                                         # root for /etc/kubernetes, kubelet, crictl
exit                                            # ALWAYS exit back to the base host before the next task
```

## Imperative power moves

Never write YAML from scratch: generate it with `--dry-run=client -o yaml`, edit the few fields the task needs, then `k apply -f`. `--dry-run=client` validates the command without creating anything; `-o yaml` prints the manifest instead of a summary.

### Pods

```bash
k run nginx --image=nginx                                   # create a pod
k run nginx --image=nginx $do > pod.yaml                     # template only
k run nginx --image=nginx --port=80 --labels=tier=web,app=nginx
k run nginx --image=nginx --port=80 --expose                 # pod + ClusterIP service in one shot
k run nginx --image=nginx --env=MODE=prod                   # resources: add requests/limits in the YAML
k run bb --image=busybox --restart=Never -- sleep 3600       # args after --
k run bb --image=busybox --restart=Never --command -- sh -c 'echo hi; sleep 3600'  # override the entrypoint

# Throwaway debug pod, deleted on exit
k run tmp --image=busybox:1.28 --rm -it --restart=Never -- wget -qO- http://web-svc:80
```

### Deployments

```bash
k create deployment nginx --image=nginx
k create deployment nginx --image=nginx --replicas=4 --port=80
k create deployment nginx --image=nginx $do > deploy.yaml    # then edit replicas, resources, etc.
k scale deployment nginx --replicas=6
k set image deployment/nginx nginx=nginx:1.27                # container-name=image
```

### Services: expose vs create service

```bash
# ClusterIP for pod redis on 6379 (reuses the pod's labels as selector)
k expose pod redis --port=6379 --name=redis-service

# NodePort: expose cannot set nodePort -> generate, add it, apply
k expose pod nginx --type=NodePort --port=80 --name=nginx-service $do > svc.yaml
#   spec.ports[0].nodePort: 30080   (range 30000-32767)
k apply -f svc.yaml

# create service sets nodePort but assumes selector app=<name>
k create service nodeport nginx --tcp=80:80 --node-port=30080 $do
k create service clusterip redis --tcp=6379:6379 $do

# Exposing a deployment (most common in the exam)
k expose deployment web --port=80 --target-port=8080 --type=NodePort
```

| Command | Selector | Sets nodePort | Use when |
| --- | --- | --- | --- |
| `k expose pod/deploy` | Copies the real labels | No (edit YAML) | Default choice |
| `k create service ...` | Assumes `app=<name>` | Yes | Labels already are `app=<name>` |

Always confirm the wiring: `k get endpoints <svc>` must list pod IPs. Empty endpoints = selector or `targetPort` mismatch.

### Everything else you can create imperatively

```bash
k create namespace dev
k create configmap app-cfg --from-literal=MODE=prod --from-file=app.properties
k create secret generic db --from-literal=user=admin --from-literal=pass=s3cr3t
k create secret tls web-tls --cert=tls.crt --key=tls.key
k create serviceaccount build-bot
k create role pod-reader --verb=get,list,watch --resource=pods
k create rolebinding rb --role=pod-reader --serviceaccount=dev:build-bot
k create clusterrole node-reader --verb=get,list --resource=nodes
k create clusterrolebinding crb --clusterrole=node-reader --user=jane
k create job pi --image=perl -- perl -Mbignum=bpi -wle 'print bpi(200)'
k create cronjob backup --image=busybox --schedule="*/5 * * * *" -- date
k create quota q1 --hard=pods=10,requests.cpu=2,requests.memory=4Gi
k create priorityclass high --value=1000000 --description="critical apps"
k create ingress web --class=nginx --rule="app.example.com/=web-svc:80"
k create token build-bot                         # short-lived SA token
```

### Edit, label, patch, replace

```bash
k label pod web tier=frontend         # add;  k label pod web tier-  removes it
k annotate deploy web owner=santi
k edit deploy web                     # live edit (deployments accept most changes)

# Pods refuse most edits. kubectl saves your rejected edit to /tmp:
k replace --force -f /tmp/kubectl-edit-123456.yaml   # delete + recreate in one step

k get pod web -o yaml > web.yaml      # or export, fix, and replace --force
k patch deploy web -p '{"spec":{"replicas":3}}'
```

### Find any field fast: kubectl explain

```bash
k explain pod.spec.containers.securityContext
k explain deploy.spec.strategy --recursive | less
k explain pods --recursive | grep -i -A3 toleration
k api-resources | grep -i netpol      # short names, apiVersion, namespaced or not
```

### Output tricks graders love

```bash
k get pods -o wide --show-labels
k get pods -l app=web,tier!=db -A
k get pods --sort-by=.metadata.creationTimestamp
k get nodes -o jsonpath='{.items[*].status.addresses[?(@.type=="InternalIP")].address}'
k get pods -o custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image,NODE:.spec.nodeName
k get pods -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.phase}{"\n"}{end}' > /opt/answer.txt
```

## Workloads and scheduling (15%)

The exam tests rollouts, config injection, autoscaling, resource limits and steering pods to (or away from) nodes. Most of it is a generated Deployment plus 5-10 lines of hand-added YAML.

### Rolling updates and rollbacks

```bash
k set image deploy/web nginx=nginx:1.27
k annotate deploy/web kubernetes.io/change-cause="bump to 1.27"   # --record is deprecated
k rollout status deploy/web
k rollout history deploy/web
k rollout history deploy/web --revision=2      # see what revision 2 contained
k rollout undo deploy/web                       # previous revision
k rollout undo deploy/web --to-revision=2
k rollout restart deploy/web                    # re-pull/re-read config, new pods
k rollout pause deploy/web ; k rollout resume deploy/web
```

```yaml
spec:
  strategy:
    type: RollingUpdate        # or Recreate (kill all, then start all)
    rollingUpdate:
      maxSurge: 25%            # extra pods allowed above replicas
      maxUnavailable: 25%      # pods allowed down during the update
```

### ConfigMaps and Secrets in pods

```yaml
spec:
  containers:
  - name: app
    image: nginx
    envFrom:                       # every key becomes an env var
    - configMapRef: {name: app-cfg}
    - secretRef: {name: db}
    env:                           # one key, renamed
    - name: DB_PASS
      valueFrom:
        secretKeyRef: {name: db, key: pass}
    volumeMounts:
    - name: cfg
      mountPath: /etc/app          # each key becomes a file
      readOnly: true
  volumes:
  - name: cfg
    configMap: {name: app-cfg}     # secret: {secretName: db}
```

```bash
k get secret db -o jsonpath='{.data.pass}' | base64 -d     # decode
echo -n 's3cr3t' | base64                                   # encode for YAML 'data:' (or use 'stringData:')
```

### Autoscaling (HPA)

```bash
# v1.35 syntax; older kubectl used --cpu-percent=50
k autoscale deployment web --min=2 --max=10 --cpu=50%
k get hpa -w
```

The HPA needs metrics-server running and CPU **requests** set on the containers; without requests the target shows `<unknown>` ([kubectl autoscale reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/)).

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: {name: web}
spec:
  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: web}
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target: {type: Utilization, averageUtilization: 50}
```

### Requests, limits, LimitRange, ResourceQuota

```yaml
    resources:
      requests: {cpu: 100m, memory: 128Mi}   # what the scheduler reserves
      limits:   {cpu: 500m, memory: 256Mi}   # CPU over = throttled; memory over = OOMKilled
```

- **LimitRange**: per-namespace default/min/max per container (applies only to pods created after it).
- **ResourceQuota**: per-namespace totals. Once a quota on CPU/memory exists, every new pod must declare requests/limits or it is rejected.

### Steering pods onto nodes

| Mechanism | Lives on | Effect | Typical task |
| --- | --- | --- | --- |
| `nodeName` | Pod | Bypasses the scheduler entirely | Scheduler is broken; place pod manually |
| `nodeSelector` | Pod | Only nodes with that exact label | Run on `disktype=ssd` nodes |
| Node affinity | Pod | Label rules with `In`, `NotIn`, `Exists`; required or preferred | "Must run on zone a or b" |
| Taints / tolerations | Node / Pod | Node repels pods; a toleration only *permits* | Dedicated or GPU nodes |
| Taint + affinity together | Both | Keeps others out AND pulls yours in | Fully dedicated nodes |

```bash
k label node node01 disktype=ssd
k taint node node01 app=blue:NoSchedule          # effects: NoSchedule | PreferNoSchedule | NoExecute
k taint node node01 app=blue:NoSchedule-         # trailing dash removes it
k describe node controlplane | grep -i taint     # node-role.kubernetes.io/control-plane:NoSchedule
```

```yaml
spec:
  tolerations:
  - key: app
    operator: Equal
    value: blue
    effect: NoSchedule
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: disktype
            operator: In
            values: [ssd]
```

### Self-healing: probes

```yaml
    readinessProbe:             # not ready = removed from Service endpoints
      httpGet: {path: /healthz, port: 8080}
      initialDelaySeconds: 5
      periodSeconds: 10
    livenessProbe:              # failing = container restarted
      exec: {command: [cat, /tmp/healthy]}
    startupProbe:               # holds off liveness until the app has started
      tcpSocket: {port: 8080}
      failureThreshold: 30
```

### DaemonSets, static pods, Jobs, init and sidecar containers

- **DaemonSet** (one pod per node): no imperative command. Generate a Deployment with `$do`, change `kind: DaemonSet`, delete `replicas`, `strategy` and `status`.
- **Static pods**: the kubelet runs any manifest in its `staticPodPath` (kubeadm default `/etc/kubernetes/manifests`). Find the path with `grep staticPodPath /var/lib/kubelet/config.yaml`. They appear in kubectl with `-<nodename>` appended; delete them by removing the file, not with kubectl.
- **Job knobs**: `completions`, `parallelism`, `backoffLimit`, `activeDeadlineSeconds`; `restartPolicy` must be `Never` or `OnFailure`.
- **Init containers** run to completion, in order, before app containers. A native **sidecar** is an init container with `restartPolicy: Always`: it starts first and keeps running.
- **PriorityClass**: set `priorityClassName` in the pod; higher-priority pods can preempt lower ones.

## Cluster architecture, installation and configuration (25%)

These tasks are long but procedural: memorize the sequence for kubeadm upgrade and etcd backup/restore, and they become free points.

### RBAC

```bash
k create sa build-bot -n dev
k create role deployer -n dev --verb=get,list,create,update,delete --resource=deployments,pods
k create rolebinding deployer-rb -n dev --role=deployer --serviceaccount=dev:build-bot

# Prove it works (graders check exactly this)
k auth can-i create deployments -n dev --as=system:serviceaccount:dev:build-bot   # yes
k auth can-i delete nodes --as=jane                                              # no
k auth can-i --list --as=jane -n dev
```

| Object | Scope | Binds with |
| --- | --- | --- |
| Role | One namespace | RoleBinding |
| ClusterRole | Cluster-wide or non-namespaced resources (nodes, PVs) | ClusterRoleBinding (all namespaces) or RoleBinding (one namespace) |

The API group matters in YAML: pods are `""` (core), deployments are `apps`, ingresses are `networking.k8s.io`. Check with `k api-resources`.

### Users, certificates and kubeconfig

```bash
openssl genrsa -out jane.key 2048
openssl req -new -key jane.key -subj "/CN=jane/O=dev-team" -out jane.csr
cat jane.csr | base64 | tr -d '\n'      # paste into the CSR's spec.request
```

```yaml
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata: {name: jane}
spec:
  request: <base64 csr>
  signerName: kubernetes.io/kube-apiserver-client
  usages: [client auth]
  expirationSeconds: 86400
```

```bash
k certificate approve jane
k get csr jane -o jsonpath='{.status.certificate}' | base64 -d > jane.crt
k config set-credentials jane --client-key=jane.key --client-certificate=jane.crt --embed-certs
k config set-context jane --cluster=kubernetes --user=jane

openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -text | grep -A2 -E 'Issuer|Not After|Alternative'
kubeadm certs check-expiration
kubeadm certs renew all        # then restart the static control-plane pods
```

### Prepare a node and bootstrap with kubeadm

```bash
swapoff -a                                          # and comment swap out of /etc/fstab
cat <<EOF | tee /etc/modules-load.d/k8s.conf
overlay
br_netfilter
EOF
modprobe overlay && modprobe br_netfilter
cat <<EOF | tee /etc/sysctl.d/k8s.conf
net.bridge.bridge-nf-call-iptables  = 1
net.bridge.bridge-nf-call-ip6tables = 1
net.ipv4.ip_forward                 = 1
EOF
sysctl --system
# containerd: SystemdCgroup = true in /etc/containerd/config.toml, then systemctl restart containerd

kubeadm init --apiserver-advertise-address=<cp-ip> --pod-network-cidr=10.244.0.0/16
mkdir -p $HOME/.kube && cp /etc/kubernetes/admin.conf $HOME/.kube/config
# install the CNI the task names (Calico/Flannel/Cilium) -> nodes go Ready
kubeadm token create --print-join-command           # run the output on each worker
```

**HA control plane**: `kubeadm init --control-plane-endpoint "lb.example.com:6443" --upload-certs`, then join extra control planes with `--control-plane --certificate-key <key>`. Stacked etcd runs on the control-plane nodes; external etcd runs on its own hosts.

### Cluster upgrade with kubeadm (one minor at a time)

```bash
# --- control plane node ---
# 1. point the apt repo at the target minor
sed -i 's/v1.34/v1.35/' /etc/apt/sources.list.d/kubernetes.list
apt-get update && apt-cache madison kubeadm          # find the exact patch, e.g. 1.35.1-1.1

# 2. kubeadm first
apt-mark unhold kubeadm && apt-get install -y kubeadm='1.35.1-1.1' && apt-mark hold kubeadm
kubeadm upgrade plan
kubeadm upgrade apply v1.35.1                       # extra control planes: kubeadm upgrade node

# 3. drain, upgrade kubelet + kubectl, restart, uncordon
kubectl drain controlplane --ignore-daemonsets
apt-mark unhold kubelet kubectl && apt-get install -y kubelet='1.35.1-1.1' kubectl='1.35.1-1.1' && apt-mark hold kubelet kubectl
systemctl daemon-reload && systemctl restart kubelet
kubectl uncordon controlplane

# --- each worker (drain from the control plane, run the rest on the worker) ---
kubectl drain node01 --ignore-daemonsets --delete-emptydir-data
# ssh node01: repo + kubeadm install, then:
kubeadm upgrade node
# kubelet + kubectl install, daemon-reload, restart kubelet, exit
kubectl uncordon node01
```

**Version skew**: the kube-apiserver is upgraded first; kubelets may lag the apiserver by up to 3 minors; kubectl stays within ±1 minor. Node maintenance alone: `k drain` (evict + cordon), `k cordon` (no new pods), `k uncordon`.

### etcd backup and restore

```bash
# Get the cert paths from the manifest rather than memory
grep -E 'cert-file|key-file|trusted-ca|listen-client' /etc/kubernetes/manifests/etcd.yaml

ETCDCTL_API=3 etcdctl snapshot save /opt/etcd-backup.db \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/server.crt \
  --key=/etc/kubernetes/pki/etcd/server.key

etcdutl snapshot status /opt/etcd-backup.db -w table

# Restore into a NEW data dir (etcdutl; older etcd: ETCDCTL_API=3 etcdctl snapshot restore)
etcdutl snapshot restore /opt/etcd-backup.db --data-dir=/var/lib/etcd-restored

# Point etcd at it: edit the hostPath of the etcd-data volume
vi /etc/kubernetes/manifests/etcd.yaml        # volumes: hostPath.path: /var/lib/etcd-restored
# kubelet recreates the static pod; wait 1-2 min, then k get pods -A
```

### Helm

```bash
helm repo add bitnami https://charts.bitnami.com/bitnami && helm repo update
helm search repo nginx --versions
helm show values bitnami/nginx > values.yaml
helm install web bitnami/nginx -n web --create-namespace --set replicaCount=2
helm install web bitnami/nginx -f values.yaml --version 18.1.0
helm list -A                          # include all namespaces
helm upgrade web bitnami/nginx --set image.tag=1.27 -n web
helm history web -n web ; helm rollback web 1 -n web
helm uninstall web -n web
helm template web bitnami/nginx > rendered.yaml   # render without installing
helm pull bitnami/nginx --untar                    # inspect a chart locally
```

### Kustomize

```yaml
# overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [../../base]
namespace: prod
namePrefix: prod-
labels:
- pairs: {env: prod}
images:
- name: nginx
  newTag: "1.27"
patches:
- target: {kind: Deployment, name: web}
  patch: |-
    - op: replace
      path: /spec/replicas
      value: 5
```

```bash
k kustomize overlays/prod             # preview the output
k apply -k overlays/prod              # apply it
k delete -k overlays/prod
```

### CRDs, operators and extension interfaces

- **CRD** adds a new API kind; an **operator** is a controller that watches that kind and acts on it. `k get crd`, `k explain <kind>.spec`, then create instances like any resource.
- **CRI** (container runtime): containerd socket at `unix:///run/containerd/containerd.sock`; inspect with `crictl ps -a`, `crictl logs`, `crictl images`.
- **CNI** (pod networking): config in `/etc/cni/net.d/`, binaries in `/opt/cni/bin/`. No CNI = nodes `NotReady`.
- **CSI** (storage drivers): `k get csidrivers`; a StorageClass `provisioner` names the driver.
- **Admission plugins**: `--enable-admission-plugins=` in `/etc/kubernetes/manifests/kube-apiserver.yaml`.

## Services and networking (20%)

Every networking task reduces to the same wiring check: labels match selectors, ports line up, and DNS resolves. Test from inside the cluster with a throwaway busybox pod, never by eye.

### Service types and ports

| Type | Reachable from | Notes |
| --- | --- | --- |
| ClusterIP (default) | Inside the cluster | Virtual IP from `--service-cluster-ip-range` |
| NodePort | `<any-node-ip>:30000-32767` | Also gets a ClusterIP |
| LoadBalancer | External LB IP | NodePort + cloud/MetalLB load balancer |
| Headless (`clusterIP: None`) | DNS returns pod IPs | StatefulSets |

`port` = the Service's port; `targetPort` = the container's port; `nodePort` = the port on every node. `k get endpoints` / `k get endpointslices` shows which pod IPs are behind it.

### DNS and CoreDNS

```bash
# <svc>.<ns>.svc.cluster.local      pods: 10-244-1-5.<ns>.pod.cluster.local
k run tmp --image=busybox:1.28 --rm -it --restart=Never -- nslookup web-svc.dev.svc.cluster.local
k -n kube-system get cm coredns -o yaml          # the Corefile
k -n kube-system get pods -l k8s-app=kube-dns
cat /var/lib/kubelet/config.yaml | grep -A1 clusterDNS
```

Use `busybox:1.28` for nslookup: newer busybox images return misleading DNS results.

### NetworkPolicy

Policies are additive allow-lists. Once any policy selects a pod for a direction (Ingress/Egress), everything not explicitly allowed in that direction is dropped. The CNI must support it (Calico, Cilium do; plain Flannel does not).

```yaml
# Default deny all ingress in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: default-deny, namespace: prod}
spec:
  podSelector: {}
  policyTypes: [Ingress]
---
# Allow only api pods from the frontend namespace on 8080, plus DNS egress
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: api-allow, namespace: prod}
spec:
  podSelector: {matchLabels: {app: api}}
  policyTypes: [Ingress, Egress]
  ingress:
  - from:
    - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: frontend}}
      podSelector: {matchLabels: {role: web}}     # same item = AND
    ports:
    - {protocol: TCP, port: 8080}
  egress:
  - to:
    - podSelector: {matchLabels: {app: db}}
    ports:
    - {protocol: TCP, port: 5432}
  - ports:                                         # forget DNS and nothing resolves
    - {protocol: UDP, port: 53}
    - {protocol: TCP, port: 53}
```

| How the `from` list is written | Meaning |
| --- | --- |
| One item holding `namespaceSelector` AND `podSelector` (no dash before `podSelector`) | Pods with that label **in** that namespace |
| Two items, each with its own dash | Anything in that namespace **OR** those pods in the policy's own namespace |

Every namespace carries the automatic label `kubernetes.io/metadata.name=<ns>`, so you can select namespaces without labeling them.

### Ingress

```bash
k create ingress web --class=nginx \
  --rule="app.example.com/=web-svc:80" \
  --rule="app.example.com/api*=api-svc:8080" $do > ing.yaml    # '*' = pathType Prefix
k get ingressclass
```

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /    # only if the task asks for path rewriting
spec:
  ingressClassName: nginx
  rules:
  - host: app.example.com
    http:
      paths:
      - path: /pay
        pathType: Prefix
        backend:
          service: {name: pay-svc, port: {number: 8080}}
```

### Gateway API (the Ingress successor, now in the curriculum)

GatewayClass (which controller) → Gateway (listeners: port, protocol, hostname) → HTTPRoute (rules to Services). No imperative commands: copy from the Gateway API docs and edit.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: web-gw, namespace: web}
spec:
  gatewayClassName: nginx            # k get gatewayclass
  listeners:
  - name: http
    protocol: HTTP
    port: 80
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: web-route, namespace: web}
spec:
  parentRefs: [{name: web-gw}]
  hostnames: [app.example.com]
  rules:
  - matches:
    - path: {type: PathPrefix, value: /api}
    backendRefs:
    - {name: api-svc, port: 8080, weight: 80}     # weights = canary split
    - {name: api-v2-svc, port: 8080, weight: 20}
```

### Where the cluster CIDRs live

```bash
grep service-cluster-ip-range /etc/kubernetes/manifests/kube-apiserver.yaml       # Service CIDR
grep cluster-cidr /etc/kubernetes/manifests/kube-controller-manager.yaml         # Pod CIDR
k -n kube-system get cm kube-proxy -o yaml | grep mode                           # iptables / ipvs / nftables
k -n kube-system logs -l k8s-app=kube-proxy | head
```

## Storage (10%)

A PVC binds to a PV only when storageClassName, access mode and capacity all match; a pod then mounts the PVC, never the PV. With a StorageClass, the PV is created for you (dynamic provisioning).

### PV → PVC → Pod

```yaml
apiVersion: v1
kind: PersistentVolume
metadata: {name: pv-log}
spec:
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual          # must equal the PVC's
  hostPath: {path: /data/log}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: claim-log}
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: manual
  resources:
    requests: {storage: 500Mi}      # <= PV capacity; binds the whole PV
---
apiVersion: v1
kind: Pod
metadata: {name: web}
spec:
  containers:
  - name: web
    image: nginx
    volumeMounts: [{name: logs, mountPath: /var/log/nginx}]
  volumes:
  - name: logs
    persistentVolumeClaim: {claimName: claim-log}
```

### StorageClass and dynamic provisioning

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"   # PVCs without a class get this one
provisioner: rancher.io/local-path        # k get csidrivers / existing SCs show valid names
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer   # PVC stays Pending until a pod uses it
allowVolumeExpansion: true                # lets you raise a PVC's storage request
```

`WaitForFirstConsumer` means a `Pending` PVC with no pod is **normal**, not a bug. `k get sc` shows the default class marked `(default)`.

### Access modes and reclaim policies

| Access mode | Short | Meaning |
| --- | --- | --- |
| ReadWriteOnce | RWO | Read-write by pods on one node |
| ReadOnlyMany | ROX | Read-only by many nodes |
| ReadWriteMany | RWX | Read-write by many nodes (NFS, CephFS) |
| ReadWriteOncePod | RWOP | Read-write by exactly one pod |

| Reclaim policy | When the PVC is deleted |
| --- | --- |
| Retain | PV goes `Released` and keeps its data; it will not rebind until you clear `spec.claimRef` |
| Delete | PV and backing storage are deleted (default for dynamic provisioning) |

### Storage gotchas

- PVC stuck `Pending`: compare `k get pv` and `k describe pvc` for class, mode and size mismatches.
- A PVC in use by a pod will not finish deleting (`Terminating`) until the pod is gone: that's the protection finalizer.
- `emptyDir` lives as long as the pod; `hostPath` lives on that one node.

## Troubleshooting (30%)

Work from the outside in: what the API says (`get`, `describe`, events), then what the container says (`logs`), then what the node says (kubelet, containerd). If `kubectl` itself fails, the problem is the control plane and you debug from the node with `crictl` and `journalctl`.

### Application layer: describe → logs → exec

```bash
k get pods -A -o wide | grep -v Running
k describe pod web | tail -20                  # Events explain 80% of failures
k logs web                                     # -c <container> for multi-container pods
k logs web --previous                          # the crashed instance (CrashLoopBackOff)
k logs deploy/web -f --tail=50
k exec -it web -- sh                           # env, cat /etc/resolv.conf, wget the service
k get events -A --sort-by=.metadata.creationTimestamp | tail -20
k get events --field-selector type=Warning
k debug node/node01 -it --image=busybox        # shell with the node's filesystem at /host
```

| Symptom | Usual cause | Where to look / fix |
| --- | --- | --- |
| `Pending` | No node fits: resources, taint, affinity, nodeSelector, unbound PVC; or scheduler down | `describe pod` events; no events at all = check kube-scheduler |
| `ImagePullBackOff` / `ErrImagePull` | Typo in image or tag, private registry without `imagePullSecrets` | `describe pod`, fix image |
| `CrashLoopBackOff` | App exits: bad command/args, missing env, failing liveness probe | `logs --previous`, probe config |
| `CreateContainerConfigError` | Referenced ConfigMap/Secret or key does not exist | `describe pod`, create the missing object |
| `OOMKilled` (exit 137) | Memory limit too low | Raise `limits.memory` |
| `Running` but 0/1 Ready | Readiness probe failing | Probe path/port; pod is removed from endpoints |
| Service unreachable | Empty endpoints, wrong `targetPort`, NetworkPolicy, DNS | `k get ep`, test from a busybox pod |

### Control plane components

```bash
k -n kube-system get pods                        # apiserver, etcd, scheduler, controller-manager
ls /etc/kubernetes/manifests/                     # static pod manifests: edit here, kubelet reapplies

# kubectl dead? the apiserver is down. Go to the node:
crictl ps -a | grep -E 'apiserver|etcd'
crictl logs <container-id>
ls /var/log/pods/ ; tail /var/log/pods/kube-system_kube-apiserver-*/kube-apiserver/*.log
journalctl -u kubelet --since "10 min ago" | grep -i apiserver
```

| Broken component | What you notice | Common planted fault |
| --- | --- | --- |
| kube-apiserver | `kubectl` refuses connection | Wrong `--etcd-servers` port, bad cert path, typo in a flag |
| etcd | apiserver crashloops | Wrong data dir or cert path in `etcd.yaml` |
| kube-scheduler | New pods stay `Pending`, no events | Wrong image or kubeconfig path in its manifest |
| kube-controller-manager | Deployments don't create pods; scaling does nothing | Wrong flag, kubeconfig or cert path |
| CoreDNS | Names don't resolve | CoreDNS pods down or Corefile edited |
| kube-proxy | ClusterIP unreachable while endpoints look fine | kube-proxy pods or its ConfigMap |

### Worker node NotReady

```bash
k describe node node01 | grep -A8 Conditions
ssh node01 ; sudo -i
systemctl status kubelet                          # inactive? -> systemctl enable --now kubelet
journalctl -u kubelet -f                          # read the actual error
systemctl status containerd
cat /var/lib/kubelet/config.yaml                  # clusterDNS, staticPodPath, cert paths
cat /etc/kubernetes/kubelet.conf | grep server    # wrong apiserver IP/port is a classic
ls /etc/cni/net.d/                                # empty = no CNI = NotReady
systemctl daemon-reload && systemctl restart kubelet
```

### Resource usage (metrics-server required)

```bash
k top nodes
k top pods -A --sort-by=cpu
k top pods --containers -n prod
k top pods -A --sort-by=memory --no-headers | head -1 | awk '{print $2}' > /opt/top-pod.txt
```

## Exam-day strategy

Points come from finished tasks, not from heroics on one hard task: bank the quick ones first, flag the rest, and come back.

1. Read the whole task, then switch context with the command it gives.
2. Copy names, namespaces, ports and paths from the task text; never retype them.
3. Anything over ~6 minutes or heavily weighted but fiddly: flag it and move on.
4. Generate YAML with `$do`, edit, `k apply -f`; keep the file in case you need to fix and re-apply.
5. Verify every task: `k get`, `k describe`, `k auth can-i`, a busybox `wget`/`nslookup`, or `cat` the output file.
6. Write output files exactly where asked (`/opt/...`), with exactly the requested content.
7. On a node: `sudo -i` for system files, and `exit` back to the base host before the next task.
8. Use the docs search for YAML you don't type daily (NetworkPolicy, PV, Gateway API, CSR) instead of recalling it.
9. Run the two killer.sh simulator sessions included with the exam; they are harder than the real thing on purpose.

## References

- [kubectl command reference](https://kubernetes.io/docs/reference/generated/kubectl/kubectl-commands)
- [kubectl usage conventions](https://kubernetes.io/docs/reference/kubectl/conventions/)
- [kubectl explain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/)
- [kubectl autoscale (v1.35 flags)](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/)
- [kubectl quick reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/)
- [CKA exam page (version, format)](https://training.linuxfoundation.org/certification/certified-Kubernetes-administrator-cka/)
- [CNCF curriculum repository](https://github.com/cncf/curriculum)
- [Kubernetes for the Absolute Beginners (Udemy)](https://cloudera.udemy.com/course/learn-kubernetes/learn/lecture/9723316#overview)
- [CKA with Practice Tests (Udemy)](https://cloudera.udemy.com/course/certified-kubernetes-administrator-with-practice-tests/)
- `kubectl create service` selector limitation: [kubernetes/kubernetes#46191](https://github.com/kubernetes/kubernetes/issues/46191); `kubectl expose` nodePort limitation: [kubernetes/kubernetes#25478](https://github.com/kubernetes/kubernetes/issues/25478)
