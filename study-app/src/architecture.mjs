// Content and markup for the interactive cluster architecture page. No DOM access here, so tests can import it.

const route = '#/theory/architecture';
const zones = { client: 'Client', control: 'Control plane', node: 'Every worker node', addon: 'Workloads and add-ons' };

export const components = [
  {
    id: 'kubectl', name: 'kubectl', tag: 'your client', zone: 'client', box: [145, 6, 130, 46],
    role: 'The command-line client. It reads your kubeconfig and turns commands into HTTPS requests to the API server.',
    breaks: 'A wrong context or kubeconfig sends commands to the wrong cluster, or nowhere at all. The cluster itself is unaffected.',
    runs: 'On your workstation or the exam terminal.',
    commands: ['k config current-context', 'k cluster-info'],
    labs: ['01', '17', '34'],
  },
  {
    id: 'apiserver', name: 'kube-apiserver', tag: 'front door to the cluster', zone: 'control', box: [110, 180, 200, 50], hub: true,
    role: 'Serves the Kubernetes API. It authenticates, authorizes, and admits every request, and it is the only component that reads and writes cluster state in etcd.',
    breaks: 'kubectl gets "connection refused" or times out, and nothing in the cluster can change. Containers that are already running keep running.',
    runs: 'Static Pod. Manifest: /etc/kubernetes/manifests/kube-apiserver.yaml',
    commands: ["k get --raw='/readyz?verbose'", '# If kubectl does not respond, run these on the control plane node\nsudo crictl ps -a | grep kube-apiserver\nsudo crictl logs <container-id>'],
    labs: ['04', '11', '29'],
  },
  {
    id: 'scheduler', name: 'kube-scheduler', tag: 'picks a node', zone: 'control', box: [22, 102, 172, 46],
    role: 'Chooses a node for each new Pod by filtering out nodes that cannot run it and scoring the rest. It only records the choice. It never starts a container.',
    breaks: 'New Pods stay Pending with no node assigned. Pods that already have a node keep running.',
    runs: 'Static Pod. Manifest: /etc/kubernetes/manifests/kube-scheduler.yaml',
    commands: ['k -n kube-system get pods -l component=kube-scheduler', 'k -n kube-system logs -l component=kube-scheduler --tail=50'],
    labs: ['22', '23'],
  },
  {
    id: 'controller-manager', name: 'kube-controller-manager', tag: 'reconciles state', zone: 'control', box: [226, 102, 172, 46],
    role: 'Runs the built-in control loops (Deployment, ReplicaSet, Node, Job, EndpointSlice, and more). Each one compares desired state with actual state and closes the gap.',
    breaks: 'Deployments create no Pods, scaling does nothing, deleted Pods are not replaced, and Service endpoints stop updating.',
    runs: 'Static Pod. Manifest: /etc/kubernetes/manifests/kube-controller-manager.yaml',
    commands: ['k -n kube-system get pods -l component=kube-controller-manager', 'k -n kube-system logs -l component=kube-controller-manager --tail=50'],
    labs: ['06', '16'],
  },
  {
    id: 'etcd', name: 'etcd', tag: 'cluster state store', zone: 'control', box: [22, 262, 172, 46],
    role: 'A consistent key-value store that holds every Kubernetes object. It is the cluster\'s source of truth, so it is what you back up and restore.',
    breaks: 'The API server cannot read or save state, so API requests fail or time out. Losing the data without a backup means losing the cluster configuration.',
    runs: 'Static Pod when stacked, or its own hosts when external. Manifest: /etc/kubernetes/manifests/etcd.yaml',
    commands: ['ETCDCTL_API=3 etcdctl endpoint health \\\n  --endpoints=https://127.0.0.1:2379 \\\n  --cacert=/etc/kubernetes/pki/etcd/ca.crt \\\n  --cert=/etc/kubernetes/pki/etcd/server.crt \\\n  --key=/etc/kubernetes/pki/etcd/server.key'],
    labs: ['29'],
  },
  {
    id: 'cloud-controller-manager', name: 'cloud-controller-manager', tag: 'optional, cloud only', zone: 'control', box: [226, 262, 172, 46], optional: true,
    role: 'Connects the cluster to a cloud provider\'s API: node addresses and lifecycle, routes, and load balancers for Services of type LoadBalancer.',
    breaks: 'LoadBalancer Services stay Pending and new cloud nodes may never be initialized. Bare-metal and kind clusters usually do not run it.',
    runs: 'Only on clusters integrated with a cloud provider. Managed services often hide it.',
    commands: ['k -n kube-system get pods | grep cloud-controller'],
    labs: [],
  },
  {
    id: 'kubelet', name: 'kubelet', tag: 'node agent', zone: 'node', box: [22, 396, 172, 46],
    role: 'The agent on each node. It makes sure the containers for Pods assigned to its node are running and healthy, and reports status back. It also runs static Pods from its manifest directory.',
    breaks: 'The node turns NotReady. Its containers keep running, but after about five minutes the control plane marks its Pods for eviction.',
    runs: 'A systemd service, not a Pod. It runs on control plane nodes too.',
    commands: ['sudo systemctl status kubelet', 'sudo journalctl -u kubelet --no-pager | tail -50'],
    labs: ['09', '10', '11'],
  },
  {
    id: 'kube-proxy', name: 'kube-proxy', tag: 'Service routing', zone: 'node', box: [226, 396, 172, 46],
    role: 'Programs iptables or nftables rules on each node so traffic sent to a Service address reaches one of its Pods.',
    breaks: 'Service rules on that node go missing or stale, so Services can fail while direct Pod IPs still work.',
    runs: 'DaemonSet in kube-system. Some network plugins replace it.',
    commands: ['k -n kube-system get pods -l k8s-app=kube-proxy -o wide', 'k -n kube-system logs -l k8s-app=kube-proxy --tail=50'],
    labs: ['11', '33'],
  },
  {
    id: 'runtime', name: 'container runtime', tag: 'containerd or CRI-O', zone: 'node', box: [22, 488, 172, 46],
    role: 'Pulls images and runs containers when the kubelet asks through the Container Runtime Interface (CRI). It also calls the CNI plugin to set up each Pod\'s network.',
    breaks: 'The node turns NotReady and no new containers can start on it.',
    runs: 'A systemd service on every node.',
    commands: ['sudo systemctl status containerd', 'sudo crictl ps -a'],
    labs: ['18', '26'],
  },
  {
    id: 'cni', name: 'CNI plugin', tag: 'Pod networking', zone: 'node', box: [226, 488, 172, 46],
    role: 'Gives each Pod an IP address and connects it to the Pod network across nodes. Plugins such as Calico also enforce NetworkPolicy.',
    breaks: 'Without a working plugin the node reports NotReady, and Pods that need the Pod network stay Pending or in ContainerCreating.',
    runs: 'Configuration in /etc/cni/net.d/, usually installed and managed by a DaemonSet.',
    commands: ['ls /etc/cni/net.d/', 'k get pods -A -o wide'],
    labs: ['05', '27', '28'],
  },
  {
    id: 'pods', name: 'Pods', tag: 'your workloads', zone: 'addon', box: [22, 584, 172, 46],
    role: 'The smallest unit you deploy: one or more containers that share a network address and volumes.',
    breaks: 'Read the status first: Pending points to scheduling or storage, ImagePullBackOff to the image, and CrashLoopBackOff to the application.',
    runs: 'On any node the scheduler selects.',
    commands: ['k get pods -o wide', 'k describe pod <pod>', 'k logs <pod> --previous'],
    labs: ['01', '02', '17'],
  },
  {
    id: 'coredns', name: 'CoreDNS', tag: 'cluster DNS', zone: 'addon', box: [226, 584, 172, 46],
    role: 'The cluster DNS server. It resolves Service names such as web.default.svc.cluster.local.',
    breaks: 'Name lookups fail inside Pods, while connecting by IP address still works.',
    runs: 'Deployment in kube-system behind the kube-dns Service. Its Pods can run on any node.',
    commands: ['k -n kube-system get pods -l k8s-app=kube-dns', 'k -n kube-system get configmap coredns -o yaml', 'k run test-dns --image=busybox:1.36 --rm -it --restart=Never -- nslookup kubernetes.default'],
    labs: ['11'],
  },
];

// Arrows point from the component that starts the interaction. Secondary lines stay hidden until they are relevant.
export const connections = [
  { from: 'kubectl', to: 'apiserver', path: 'M210 52V180', note: 'kubectl sends every command to the API server over HTTPS.' },
  { from: 'scheduler', to: 'apiserver', path: 'M108 148 150 180', note: 'The scheduler watches for Pods with no node, then writes its choice back as a binding.' },
  { from: 'controller-manager', to: 'apiserver', path: 'M312 148 270 180', note: 'Controllers watch objects through the API server and create, update, or delete objects to match the desired state.' },
  { from: 'apiserver', to: 'etcd', path: 'M150 230 108 262', note: 'The API server stores and reads all cluster state in etcd. No other control plane component does.' },
  { from: 'cloud-controller-manager', to: 'apiserver', path: 'M312 262 270 230', note: 'The cloud controller manager watches Nodes and Services through the API server and updates them with cloud details.' },
  { from: 'kubelet', to: 'apiserver', path: 'M108 396V348H210V230', note: 'The kubelet watches for Pods assigned to its node and reports status. The API server also calls the kubelet for logs and exec.' },
  { from: 'kube-proxy', to: 'apiserver', path: 'M312 396V348H210V230', note: 'kube-proxy watches Services and EndpointSlices to keep its routing rules current.' },
  { from: 'kubelet', to: 'runtime', path: 'M108 442V488', label: ['CRI', 118, 469], note: 'The kubelet tells the container runtime which containers to run, using CRI.' },
  { from: 'runtime', to: 'cni', path: 'M194 511H226', label: ['CNI', 200, 503], note: 'The container runtime calls the CNI plugin when it creates a Pod sandbox.' },
  { from: 'runtime', to: 'pods', path: 'M108 534V584', note: 'The container runtime pulls images and runs the containers in each Pod.' },
  { from: 'cni', to: 'pods', path: 'M248 534 176 584', note: 'The CNI plugin gives each Pod its IP address and network connectivity.' },
  { from: 'pods', to: 'coredns', path: 'M194 607H226', label: ['DNS', 200, 599], note: 'Pods ask CoreDNS to resolve Service names.' },
  { from: 'kube-proxy', to: 'pods', path: 'M240 442 218 460V570L194 592', secondary: true, note: 'The rules kube-proxy writes forward Service traffic to Pod IPs.' },
  { from: 'coredns', to: 'apiserver', path: 'M398 607H407V205H310', secondary: true, note: 'CoreDNS watches Services and EndpointSlices through the API server to build its records.' },
];

export const steps = [
  {
    title: 'You send the request', nodes: ['kubectl', 'apiserver'], edges: [['kubectl', 'apiserver']],
    text: 'kubectl sends the new Deployment to the API server, which authenticates you, checks RBAC, and runs admission.',
    stall: 'You see Forbidden, an admission error, or "connection refused".',
  },
  {
    title: 'The Deployment is stored', nodes: ['apiserver', 'etcd'], edges: [['apiserver', 'etcd']],
    text: 'The API server saves the Deployment in etcd and answers "deployment.apps/web created". No Pod exists yet.',
    stall: 'API requests fail or time out.',
  },
  {
    title: 'Controllers create the Pods', nodes: ['controller-manager', 'apiserver'], edges: [['controller-manager', 'apiserver']],
    text: 'The Deployment controller creates a ReplicaSet. The ReplicaSet controller then creates two Pod objects, with no node assigned.',
    stall: 'The Deployment exists, but there are no Pods.',
  },
  {
    title: 'The scheduler picks a node', nodes: ['scheduler', 'apiserver'], edges: [['scheduler', 'apiserver']],
    text: 'The scheduler notices the unassigned Pods and binds each one to a suitable node.',
    stall: 'Pods stay Pending with no node. Check the events with k describe pod.',
  },
  {
    title: 'The kubelet takes over', nodes: ['kubelet', 'apiserver', 'runtime'], edges: [['kubelet', 'apiserver'], ['kubelet', 'runtime']],
    text: 'The kubelet on the chosen node sees a Pod assigned to it and asks the container runtime, over CRI, to create it.',
    stall: 'The Pod has a node but stays Pending, and the node may be NotReady.',
  },
  {
    title: 'The Pod gets a network', nodes: ['runtime', 'cni', 'pods'], edges: [['runtime', 'cni'], ['cni', 'pods']],
    text: 'The runtime creates the Pod sandbox and calls the CNI plugin, which assigns the Pod its IP address.',
    stall: 'The Pod is stuck in ContainerCreating.',
  },
  {
    title: 'The containers start', nodes: ['runtime', 'pods'], edges: [['runtime', 'pods']],
    text: 'The runtime pulls the nginx image and starts the container inside the Pod.',
    stall: 'ImagePullBackOff or CrashLoopBackOff.',
  },
  {
    title: 'Status flows back', nodes: ['kubelet', 'apiserver'], edges: [['kubelet', 'apiserver']],
    text: 'The kubelet reports the Pod status to the API server, and k get pods shows Running. kube-proxy and CoreDNS were not needed for this. They matter once you put a Service in front of the Pods.',
    stall: 'The status goes stale and the node may show NotReady.',
  },
];

const escape = (value) => String(value).replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const find = (id) => components.find((item) => item.id === id);
export const edgeId = (from, to) => `${from}-${to}`;
const link = (id) => `<a href="${route}/${id}">${escape(find(id).name)}</a>`;

/** Returns what the current view shows, or undefined for an unknown component. An invalid step is ignored. */
export function selection(componentId, query = '') {
  const number = Number(new URLSearchParams(query).get('step'));
  if (steps[number - 1]) return { step: number };
  if (!componentId) return {};
  return find(componentId) ? { component: componentId } : undefined;
}

/** Which nodes and connections to emphasize. Returns undefined when nothing is selected. */
export function highlight({ component, step }) {
  if (step) {
    const { nodes, edges } = steps[step - 1];
    return { focus: new Set(nodes), related: new Set(), edges: new Set(edges.map(([from, to]) => edgeId(from, to))) };
  }
  if (!component) return undefined;
  const linked = connections.filter(({ from, to }) => from === component || to === component);
  return {
    focus: new Set([component]),
    related: new Set(linked.map(({ from, to }) => from === component ? to : from)),
    edges: new Set(linked.map(({ from, to }) => edgeId(from, to))),
  };
}

export function diagram() {
  const marker = (id) => `<marker id="${id}" class="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8"
    markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 8 4 0 8z"/></marker>`;
  const lines = connections.map(({ from, to, path, secondary }) =>
    `<path class="arch-edge${secondary ? ' secondary' : ''}" data-edge="${edgeId(from, to)}" d="${path}" marker-end="url(#arch-arrow)"/>`).join('');
  const labels = connections.flatMap(({ from, to, label }) => label
    ? [`<text class="arch-edge-label" data-label="${edgeId(from, to)}" x="${label[1]}" y="${label[2]}">${label[0]}</text>`] : []).join('');
  const nodes = components.map(({ id, name, tag, box: [x, y, width, height], hub, optional }) =>
    `<a class="arch-node${hub ? ' hub' : ''}${optional ? ' optional' : ''}" data-node="${id}" href="${route}/${id}" aria-label="${escape(`${name}: ${tag}`)}">
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="10"/>
      <text class="arch-name" x="${x + width / 2}" y="${y + height / 2 - 3}">${escape(name)}</text>
      <text class="arch-tag" x="${x + width / 2}" y="${y + height / 2 + 13}">${escape(tag)}</text></a>`).join('');
  return `<svg class="arch-svg" viewBox="0 0 420 664" role="group" aria-label="Kubernetes cluster architecture. Select a component for details.">
    <defs>${marker('arch-arrow')}${marker('arch-arrow-active')}</defs>
    <g aria-hidden="true">
      <rect class="arch-zone" x="6" y="70" width="408" height="256" rx="16"/>
      <rect class="arch-zone stacked" x="12" y="371" width="408" height="286" rx="16"/>
      <rect class="arch-zone solid" x="6" y="364" width="408" height="286" rx="16"/>
      <text class="arch-zone-label" x="20" y="90">CONTROL PLANE</text>
      <text class="arch-zone-label" x="20" y="384">WORKER NODE</text>
      <text class="arch-zone-label end" x="400" y="384">ONE OF MANY</text>
    </g>
    <g class="arch-edges" aria-hidden="true">${lines}</g>
    <g aria-hidden="true">${labels}</g>
    ${nodes}
  </svg>`;
}

function componentPanel(id, labs) {
  const item = find(id);
  const relations = connections.filter(({ from, to }) => from === id || to === id)
    .map(({ from, to, note }) => `<li><strong>${link(from === id ? to : from)}</strong><span>${escape(note)}</span></li>`).join('');
  const practice = item.labs.flatMap((labId) => labs.filter((lab) => lab.id === labId))
    .map((lab) => `<li><a href="#/lab/${lab.id}">Lab ${lab.id}: ${escape(lab.title)}</a></li>`).join('');
  return `<p class="eyebrow">${zones[item.zone]}</p><h2>${escape(item.name)}</h2>
    <p>${escape(item.role)}</p>
    <h3>How it connects</h3><ul class="arch-relations">${relations}</ul>
    <h3>If it breaks</h3><p>${escape(item.breaks)}</p>
    <h3>Check it</h3><p>${escape(item.runs)}</p>
    ${item.commands.map((command) => `<pre><code class="language-bash">${escape(command)}</code></pre>`).join('')}
    ${practice ? `<h3>Practice</h3><ul>${practice}</ul>` : ''}
    <p><a href="${route}">Back to the whole cluster</a></p>`;
}

function stepPanel(number) {
  const step = steps[number - 1];
  const control = (target, key, label, style) => target >= 1 && target <= steps.length
    ? `<a class="button ${style}" data-control="${key}" href="${route}?step=${target}">${label}</a>` : '';
  return `<p class="eyebrow">Follow a Deployment · Step ${number} of ${steps.length}</p><h2>${escape(step.title)}</h2>
    <pre><code class="language-bash">k create deploy web --image=nginx --replicas=2</code></pre>
    <p>${escape(step.text)}</p>
    <p class="notice"><strong>If it stalls here:</strong> ${escape(step.stall)}</p>
    <div class="actions">${control(number - 1, 'back', '← Back', 'secondary')}
      ${control(number + 1, 'next', 'Next →', 'primary')}
      <a class="button secondary" data-control="exit" href="${route}">${number === steps.length ? 'Finish' : 'Exit'}</a></div>`;
}

function introPanel() {
  return `<p class="eyebrow">The whole cluster</p><h2>Select a component</h2>
    <p>Choose any box to see what it does, what it talks to, and how to troubleshoot it. Arrows point from the component that starts the interaction.</p>
    <ul>
      <li>Everything goes through the API server, and only the API server talks to etcd.</li>
      <li>The scheduler picks a node. The kubelet on that node gets the Pod running.</li>
      <li>Control plane nodes run a kubelet and a container runtime too.</li>
    </ul>
    <h3>Components</h3><ul class="arch-index">${components.map(({ id }) => `<li>${link(id)}</li>`).join('')}</ul>`;
}

export function panel({ component, step }, labs) {
  if (step) return stepPanel(step);
  return component ? componentPanel(component, labs) : introPanel();
}
