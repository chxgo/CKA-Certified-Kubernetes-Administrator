import { diagram, highlight, panel, selection, steps } from './architecture.mjs';
import content from './content.mjs';
import { attemptMode, matchingLabs, readState, storageKey } from './state.mjs';

const { labs, domains, lessons, references, exams, labSetup, examDetails, labVersion, github } = content;
const main = document.querySelector('main');
const announcement = document.querySelector('#announcement');
let storage;
try { storage = window.localStorage; } catch { /* The guide works without persistence. */ }
const state = readState(storage);
const statuses = { 'not-started': 'Not started', 'in-progress': 'In progress', revisit: 'Revisit', complete: 'Complete' };
const environments = { local: 'Single-node lab', kubeadm: 'kubeadm / VM lab', specific: 'Check requirements', unknown: 'Requirements unknown' };
const filters = { search: '', domain: '', time: '', environment: '', status: '' };
let timer;

function persist() {
  try {
    if (!storage) throw new Error();
    storage.setItem(storageKey, JSON.stringify(state));
  } catch {
    announcement.textContent = 'Browser storage is unavailable. Progress will reset when this page reloads.';
  }
}

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const statusOf = (lab) => state.progress[lab.id] ?? 'not-started';
const duration = (lab) => lab.minutes == null ? 'Time unknown' : `${lab.minutes} min`;
const sourceLink = (file) => `<a class="plain-link" href="${github}/blob/main/${escape(file)}">View source ↗</a>`;
const count = (number, label) => `${number} ${label}${number === 1 ? '' : 's'}`;
const domainLabs = (name) => `#/labs?domain=${encodeURIComponent(name)}`;

document.querySelector('#baseline').textContent = `Kubernetes ${labVersion}`;

function heading(kicker, title, description) {
  return `<div class="page-heading"><p class="eyebrow">${kicker}</p><h1>${escape(title)}</h1>${description ? `<p>${description}</p>` : ''}</div>`;
}

// Five steps from green (10%) to red (30%).
const heat = (weight) => Math.min(4, Math.max(0, Math.round((weight - 10) / 5)));

function lessonList() {
  return `<p class="weight-heading">Exam weight</p><div class="link-list">${lessons.map(({ id, name, weight }) =>
    `<a href="#/theory/${id}"><span>${id}. ${escape(name)}</span><span class="domain-weight weight-box heat-${heat(weight)}">${weight}%</span></a>`).join('')}</div>`;
}

const architectureLink = `<a class="arch-promo" href="#/theory/architecture">
  <span><strong>Cluster architecture</strong><small>Explore each component and follow a Deployment through the cluster.</small></span>
  <span aria-hidden="true">→</span></a>`;

function updateArchitecture(view) {
  const side = main.querySelector('#arch-panel');
  const hadFocus = side.contains(document.activeElement);
  const control = hadFocus ? document.activeElement.dataset.control : undefined;
  side.innerHTML = panel(view, labs);
  side.scrollTop = 0;
  addCopyButtons(side);

  const marked = highlight(view);
  const figure = main.querySelector('.arch-figure');
  figure.classList.toggle('has-selection', Boolean(marked));
  for (const node of figure.querySelectorAll('[data-node]')) {
    const id = node.dataset.node;
    node.classList.toggle('is-active', Boolean(marked?.focus.has(id)));
    node.classList.toggle('is-related', Boolean(marked?.related.has(id)));
    if (view.component === id) node.setAttribute('aria-current', 'true');
    else node.removeAttribute('aria-current');
  }
  for (const edge of figure.querySelectorAll('[data-edge]')) {
    const active = Boolean(marked?.edges.has(edge.dataset.edge));
    edge.classList.toggle('is-active', active);
    edge.setAttribute('marker-end', `url(#arch-arrow${active ? '-active' : ''})`);
    // Paint highlighted lines last so dimmed lines sharing a segment do not cover them.
    if (active) edge.parentElement.append(edge);
  }
  for (const label of figure.querySelectorAll('[data-label]')) {
    label.classList.toggle('is-active', Boolean(marked?.edges.has(label.dataset.label)));
  }

  if (hadFocus) {
    (side.querySelector(`[data-control="${control}"]`) ?? side).focus({ preventScroll: true });
  }
}

function architecture(componentId, query) {
  const view = selection(componentId, query);
  if (!view) return missing();
  main.innerHTML = `<a class="back" href="#/theory">← CKA theory</a>
    ${heading('THEORY / CLUSTER ARCHITECTURE', 'Cluster architecture', 'See what each component does and how they work together.')}
    <p class="actions arch-actions"><a class="button primary" href="#/theory/architecture?step=1">Follow a Deployment <span aria-hidden="true">→</span></a></p>
    <div class="arch-layout" id="architecture">
      <div class="arch-figure">${diagram()}</div>
      <aside class="prose arch-panel" id="arch-panel" tabindex="-1" aria-label="Details"></aside>
    </div>`;
  updateArchitecture(view);
}

// Moves between components or steps without rebuilding the page or jumping to the top.
function changeArchitecture(view) {
  updateArchitecture(view);
  announcement.textContent = view.step
    ? `Step ${view.step} of ${steps.length}: ${steps[view.step - 1].title}`
    : `Showing ${main.querySelector('#arch-panel h2').textContent}`;
  const boxes = [...main.querySelectorAll('.arch-node.is-active')].map((node) => node.getBoundingClientRect());
  if (!boxes.length) return;
  if (!window.matchMedia('(max-width: 900px)').matches) {
    // A walkthrough moves all over the diagram, so bring the whole figure on screen.
    const figure = main.querySelector('.arch-figure');
    if (view.step && figure.getBoundingClientRect().bottom > window.innerHeight) figure.scrollIntoView();
    return;
  }
  // On narrow screens the panel covers the bottom of the viewport, so keep the lit components above it.
  const top = Math.min(...boxes.map((box) => box.top));
  const height = Math.max(...boxes.map((box) => box.bottom)) - top;
  const panelBox = main.querySelector('#arch-panel').getBoundingClientRect();
  // The height the panel will cover once it sticks to the bottom, even if it has not yet.
  const space = window.innerHeight - panelBox.height;
  if (top < 8 || top + height > space - 8) window.scrollBy(0, top - Math.max(8, (space - height) / 2));
}

function theory(id, component, query) {
  if (id === 'architecture') return architecture(component, query);
  const lesson = lessons.find((item) => item.id === id);
  if (id && !lesson) return missing();
  if (!lesson) {
    main.innerHTML = `${heading('START HERE', 'CKA theory', 'Learn the five domains in syllabus order, then put each one into practice.')}${architectureLink}${lessonList()}`;
    return;
  }
  main.innerHTML = `<a class="back" href="#/theory">← CKA theory</a>
    ${heading(`THEORY / DOMAIN ${lesson.id}`, lesson.name)}
    <div class="reader-meta"><span class="domain-weight">${lesson.weight}% exam weight</span>${sourceLink(lesson.file)}</div>
    ${lesson.domain === 'Cluster Architecture' ? architectureLink : ''}
    <div class="reader-layout"><article class="prose" id="lesson-content">${lesson.html}
      <p class="actions"><a class="button primary" href="${domainLabs(lesson.domain)}">Practice this domain →</a></p>
    </article><aside class="reader-aside"><nav class="panel" id="contents" aria-label="On this page"></nav></aside></div>`;
  fillContents(main.querySelector('#lesson-content'), `#/theory/${id}`);
}

function labCard(lab) {
  const status = statusOf(lab);
  return `<a class="lab-card" href="#/lab/${escape(lab.id)}">
    <div class="card-top"><span class="lab-number">LAB ${escape(lab.id)}</span><span class="card-arrow" aria-hidden="true">↗</span></div>
    <p class="card-domain">${escape(lab.domain ?? 'Domain unknown')}</p>
    <h3>${escape(lab.title)}</h3>
    <div class="card-meta"><span>${duration(lab)}</span><span>${escape(lab.difficulty ?? 'Difficulty unknown')}</span>
      ${lab.supplemental ? '<span class="badge">Supplemental</span>' : ''}</div>
    <div class="card-bottom"><span>${environments[lab.environment]}</span><span class="badge ${escape(status)}">${statuses[status]}</span></div>
  </a>`;
}

function overview() {
  const completed = labs.filter((lab) => statusOf(lab) === 'complete').length;
  const revisits = labs.filter((lab) => statusOf(lab) === 'revisit');
  const last = labs.find((lab) => lab.id === state.lastLab);
  const resume = last && statusOf(last) !== 'complete' ? last : labs.find((lab) => statusOf(lab) !== 'complete');
  const featured = ['01', '11', '33'].flatMap((id) => labs.filter((lab) => lab.id === id));
  const domainRows = domains.map(({ name, weight }) => {
    const group = labs.filter((lab) => lab.domain === name && !lab.supplemental);
    const done = group.filter((lab) => statusOf(lab) === 'complete').length;
    return `<a class="domain-row" href="${domainLabs(name)}">
      <span>${escape(name)}</span><span class="domain-weight">${weight}% exam weight</span>
      <span class="domain-count">${done} / ${group.length}</span><span aria-hidden="true">↗</span></a>`;
  }).join('');
  main.innerHTML = `<section class="hero">
      <div class="hero-copy"><p class="eyebrow"><span></span> CERTIFIED KUBERNETES ADMINISTRATOR</p>
      <h1>CKA study guide</h1>
      <p>Learn the five CKA domains, then practice real cluster tasks and troubleshoot broken workloads.</p>
      <div class="actions"><a class="button primary" href="#/theory">Start with theory <span aria-hidden="true">→</span></a>
      ${resume ? `<a class="button secondary" href="#/lab/${resume.id}">${last ? 'Resume practice' : 'Start practicing'} <span aria-hidden="true">→</span></a>` : ''}
      <a class="button secondary" href="#/labs">Browse the library</a></div></div>
      <svg class="hero-art" viewBox="0 0 290 240" fill="none" aria-hidden="true">
        <defs><pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="var(--accent-border)" opacity=".35"/></pattern></defs>
        <rect x="0" y="0" width="290" height="240" fill="url(#dots)"/>
        <g stroke="var(--accent-border)" stroke-width="1.2"><path d="m148 28 77 44v90l-77 45-77-45V72zM148 28v89m77-45-77 45-77-45m77 45v90"/>
        <path d="m148 51 57 33v66l-57 34-57-34V84zM57 75l-21 12v30m202-45 18 10v38M57 161l-21-12v-15m202 30 18-10v-21" opacity=".65"/></g>
        <path d="m148 73 38 22v44l-38 22-38-22V95z" fill="var(--accent-dark)" stroke="var(--on-navy-muted)" stroke-width="2"/>
        <path d="m110 95 38 22 38-22m-38 22v44" stroke="var(--on-navy-muted)" stroke-width="2"/>
        <circle cx="148" cy="117" r="5" fill="var(--on-navy)"/><circle cx="36" cy="117" r="3" fill="var(--on-navy-muted)"/><circle cx="256" cy="120" r="3" fill="var(--on-navy-muted)"/>
      </svg>
    </section>
    <section class="section"><div class="section-head"><div><p class="eyebrow">START HERE</p><h2>CKA theory</h2></div></div>
      ${lessonList()}</section>
    <section class="summary" aria-label="Study progress">
      <div><p class="eyebrow">LAB PROGRESS</p><strong>${completed}<span> / ${labs.length}</span></strong>
        <progress value="${completed}" max="${labs.length}" aria-label="Completed labs"></progress></div>
      <a href="#/labs?status=revisit"><p class="eyebrow">TO REVISIT</p><strong>${revisits.length}</strong><span>Open review queue ↗</span></a>
      <a href="#/exams"><p class="eyebrow">TIMED PRACTICE</p><strong>${exams.length}</strong><span>Explore mock exams ↗</span></a>
    </section>
    <section class="section"><div class="section-head"><div><p class="eyebrow">HANDS-ON PRACTICE</p><h2>${revisits.length ? 'Labs to revisit' : 'Start with these labs'}</h2></div>
      <a class="plain-link" href="#/labs${revisits.length ? '?status=revisit' : ''}">View ${revisits.length ? 'review queue' : 'all labs'} →</a></div>
      <div class="card-grid">${(revisits.length ? revisits.slice(0, 3) : featured).map(labCard).join('')}</div></section>
    <section class="section"><div class="section-head"><div><p class="eyebrow">EXAM COVERAGE</p><h2>Practice by domain</h2></div></div>
      <div class="domain-list">${domainRows}</div></section>`;
}

function select(label, name, placeholder, options) {
  return `<label>${label}<select name="${name}"><option value="">${placeholder}</option>${options.map(([value, text]) =>
    `<option value="${escape(value)}"${filters[name] === value ? ' selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
}

function catalog() {
  const domainOptions = [...new Set(labs.map((lab) => lab.domain).filter(Boolean))].sort();
  main.innerHTML = `${heading('01 / PRACTICE', 'Lab library', 'Find a lab that fits your cluster, study time, and exam focus.')}
    <p><a class="plain-link" href="#/lab-setup">Set up a practice cluster →</a></p>
    <form id="filters" class="filters" aria-label="Filter labs">
      <label class="search">Search labs<input name="search" type="search" placeholder="Try “NodePort”" value="${escape(filters.search)}"></label>
      ${select('Domain', 'domain', 'All domains', domainOptions.map((name) => [name, name]))}
      ${select('Time available', 'time', 'Any duration', [['15', '15 min or less'], ['20', '20 min or less'], ['30', '30 min or less'], ['unknown', 'Time unknown']])}
      ${select('Lab environment', 'environment', 'Any environment', Object.entries(environments))}
      ${select('Progress', 'status', 'Any status', Object.entries(statuses))}
    </form>
    <div class="results-bar"><p id="result-count" aria-live="polite"></p><button data-action="reset-filters" class="link-button">Clear filters</button></div>
    <div id="lab-results" class="card-grid"></div>`;
  updateResults();
}

function updateResults() {
  const results = matchingLabs(labs, filters, state.progress);
  main.querySelector('#result-count').textContent = `${results.length} of ${labs.length} labs`;
  main.querySelector('#lab-results').innerHTML = results.map(labCard).join('') ||
    '<p class="notice">No labs match those filters. Try clearing a filter or broadening the search.</p>';
}

function reader(lab) {
  if (state.lastLab !== lab.id) {
    state.lastLab = lab.id;
    persist();
  }
  const metadata = [lab.domain ?? 'Domain unknown', duration(lab), lab.difficulty, lab.supplemental && 'Supplemental'].filter(Boolean);
  main.innerHTML = `<a class="back" href="#/labs">← Lab library</a>
    ${heading(`LAB ${escape(lab.id)} / ${escape(lab.domain ?? 'PRACTICE')}`, lab.title)}
    <div class="reader-meta"><div class="card-meta">${metadata.map((item) => `<span>${escape(item)}</span>`).join('')}</div>${sourceLink(lab.file)}</div>
    <div class="reader-layout"><article class="prose" id="lab-content">${lab.html}
      ${lab.rubric ? `<details><summary>Self-grading rubric</summary>${lab.rubric}</details>` : ''}</article>
      <aside class="reader-aside"><div class="panel"><label for="lab-status">Your progress</label>
        <select id="lab-status" data-lab="${lab.id}">${Object.entries(statuses).map(([value, label]) =>
    `<option value="${value}"${statusOf(lab) === value ? ' selected' : ''}>${label}</option>`).join('')}</select>
        <p>Progress is stored in this browser when storage is available. Mark complete after you verify your work.</p></div>
        <nav class="panel" id="contents" aria-label="On this page"></nav></aside></div>`;
  const body = main.querySelector('#lab-content');
  if (!Object.keys(lab.fields).length) {
    body.insertAdjacentHTML('afterbegin', '<p class="notice">No explicit lab requirements or test record. Review the exercise before choosing a cluster.</p>');
  }
  fillContents(body, `#/lab/${lab.id}`);
}

function fillContents(body, page, selector = ':scope > h2') {
  const headings = [...body.querySelectorAll(selector)];
  main.querySelector('#contents').innerHTML = '<strong>On this page</strong>' + headings.map((entry) =>
    `<a href="${page}#${encodeURIComponent(entry.id)}">${escape(entry.textContent)}</a>`).join('');
}

function guidePage(page) {
  const setup = page === '/lab-setup';
  const entry = setup ? labSetup : examDetails;
  const title = setup ? 'Lab setup' : 'CKA exam details';
  const footer = setup
    ? '<p class="actions"><a class="button primary" href="#/labs">Browse the lab library →</a></p>'
    : `<div class="guide-scroll scope-diagram" tabindex="0" role="region" aria-label="Certification scope diagram">
        <img src="${escape(entry.diagram)}" alt="CKA covers cluster administration, CKAD covers application development, and CKS covers security. CKA and CKAD share roughly 40% of their topics. CKA is required for CKS.">
      </div>`;
  main.innerHTML = `${heading(setup ? 'START HERE' : 'EXAM INFORMATION', title)}
    <div class="reader-meta">${sourceLink(entry.file)}</div>
    <div class="reader-layout"><article class="prose" id="guide-content">${entry.html}${footer}</article>
      <aside class="reader-aside"><nav class="panel" id="contents" aria-label="On this page"></nav></aside></div>`;
  const body = main.querySelector('#guide-content');
  fillContents(body, `#${page}`, setup ? ':scope > h3' : ':scope > h2');
  const comparison = body.querySelector('table:has(th:nth-child(4))');
  if (comparison) {
    const wrapper = document.createElement('div');
    wrapper.className = 'guide-scroll certification-table';
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', 'Certification comparison table');
    comparison.before(wrapper);
    wrapper.append(comparison);
  }
}

function reference(id) {
  const entry = references.find((item) => item.id === id);
  if (id && !entry) return missing();
  if (entry) {
    main.innerHTML = `<a class="back" href="#/reference">← Reference</a>${heading('03 / REFERENCE', entry.title)}
      <div class="reader-meta">${id === 'exam-cheat-sheet'
        ? '<a class="plain-link" href="cka-exam-cheat-sheet.md" download>Download Markdown</a>'
        : sourceLink(entry.file)}</div><article class="prose">${entry.html}</article>`;
    return;
  }
  main.innerHTML = `${heading('03 / REFERENCE', 'Reference desk', 'Keep commands, troubleshooting steps, and copyable manifests close at hand.')}
    <div class="link-list">${references.filter((item) => !item.id.endsWith('.yaml')).map((item) =>
    `<a href="#/reference/${item.id}">${escape(item.title)} <span aria-hidden="true">↗</span></a>`).join('')}</div>
    <section class="section"><div class="section-head"><h2>YAML skeletons</h2></div><div class="link-list">
    ${references.filter((item) => item.id.endsWith('.yaml')).map((item) =>
    `<a href="#/reference/${item.id}">${escape(item.title)} <span aria-hidden="true">↗</span></a>`).join('')}</div></section>`;
}

function examList() {
  main.innerHTML = `${heading('02 / SIMULATION', 'Mock exams', 'Set aside an uninterrupted session. Work in your own lab, flag questions to revisit, and compare your work with the solutions afterward.')}
    <p class="notice">These are practice scenarios. Some assume existing resources, controllers, or node access. Review each prompt and prepare a disposable lab before starting.</p>
    <div class="card-grid">${exams.map((exam) => {
    const mode = attemptMode(state.attempts[exam.id]);
    const label = { ready: 'Open exam', active: 'Resume attempt', review: 'Review attempt' }[mode];
    return `<a class="lab-card" href="#/exam/${exam.id}"><div class="card-top"><span class="lab-number">EXAM ${exam.id}</span>
      <span class="card-arrow" aria-hidden="true">↗</span></div><h3>${escape(exam.title)}</h3>
      <div class="card-meta"><span>${exam.minutes} min</span><span>${count(exam.questions.length, 'question')}</span></div>
      <div class="card-bottom">${label}</div></a>`;
  }).join('')}</div><p><a class="plain-link" href="#/reference/exam-guide">Read the mock exam guide →</a></p>`;
}

function examPage(exam, questionNumber) {
  const attempt = state.attempts[exam.id];
  const mode = attemptMode(attempt);
  const question = exam.questions.find((item) => item.number === questionNumber) ??
    exam.questions.find((item) => item.number === attempt?.question) ?? exam.questions[0];
  const questionLink = (number) => `#/exam/${exam.id}/${number}`;
  const previous = exam.questions[exam.questions.indexOf(question) - 1];
  const next = exam.questions[exam.questions.indexOf(question) + 1];
  const meta = `<div class="reader-meta"><div class="card-meta"><span>${exam.minutes} minutes</span><span>${count(exam.questions.length, 'question')}</span></div></div>`;
  main.innerHTML = `<a class="back" href="#/exams">← Mock exams</a>${heading('02 / SIMULATION', exam.title)}${meta}`;
  if (mode === 'ready') {
    main.insertAdjacentHTML('beforeend', `<section class="panel exam-intro"><h2>Before you start</h2>
      <p>Use a disposable practice cluster. If a prompt describes a resource as already deployed or configured, prepare that starting state separately. Some questions also require add-ons or node access.</p>
      <p>The timer keeps running if you refresh or leave the page. Opening a prompt in reading mode does not start the timer.</p>
      <div class="actions"><button class="button primary" data-action="start-exam">Start timed attempt</button>
      <a class="button secondary" href="#/exam/${exam.id}/read">Read prompts</a></div></section>`);
    if (questionNumber === 'read') {
      main.insertAdjacentHTML('beforeend', `<article class="prose">${exam.questions.map((item) =>
        `<h2>Question ${item.number}: ${escape(item.title)}</h2>${item.html}`).join('')}</article>`);
    }
    return;
  }
  if (mode === 'active' && attempt.question !== question.number) {
    attempt.question = question.number;
    persist();
  }
  const flagged = attempt.flags.includes(question.number);
  main.insertAdjacentHTML('beforeend', `<div class="exam-toolbar panel">${mode === 'active'
    ? '<strong id="exam-timer" aria-label="Time remaining"></strong><button class="button secondary" data-action="finish-exam">Finish attempt</button>'
    : '<strong>Attempt review</strong><button class="button secondary" data-action="restart-exam">Start new attempt</button>'}</div>
    <nav class="question-nav" aria-label="Exam questions">${exam.questions.map((item) => {
    const flag = attempt.flags.includes(item.number);
    return `<a href="${questionLink(item.number)}"${item === question ? ' aria-current="step"' : ''}
      aria-label="Question ${item.number}${flag ? ', flagged' : ''}">${item.number}${flag ? '<span aria-hidden="true">•</span>' : ''}</a>`;
  }).join('')}</nav>
    <article class="prose"><div class="section-head"><h2>Question ${question.number}: ${escape(question.title)}</h2>
      ${mode === 'active' ? `<button class="button secondary" aria-pressed="${flagged}" data-action="flag-question" data-number="${question.number}">${flagged ? 'Flagged' : 'Flag for review'}</button>` : ''}</div>
      ${question.html}
      ${mode === 'review' ? `<details><summary>Reveal solution</summary>${question.answer}</details>
        ${exam.scoring ? `<details><summary>Self-scoring guide</summary>${exam.scoring}</details>` : ''}` : ''}
    </article><nav class="exam-pagination" aria-label="Question navigation">
    ${previous ? `<a class="button secondary" href="${questionLink(previous.number)}">← Previous</a>` : '<span></span>'}
    ${next ? `<a class="button secondary" href="${questionLink(next.number)}">Next →</a>` : ''}</nav>`);
  if (mode === 'active') {
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1000));
      if (!seconds) return route();
      const minutes = Math.floor(seconds / 60);
      main.querySelector('#exam-timer').textContent = `${minutes}:${String(seconds % 60).padStart(2, '0')} remaining`;
    };
    timer = setInterval(tick, 1000);
    tick();
  }
}

function missing() {
  main.innerHTML = `${heading('FIELD GUIDE', 'Page not found')}<a class="button primary" href="#/">Back to overview</a>`;
}

function locationParts() {
  const [address = '/', anchor] = (location.hash.slice(1) || '/').split('#');
  const [page, query = ''] = address.split('?');
  return { page, query, anchor };
}

function addCopyButtons(root = main) {
  for (const code of root.querySelectorAll('.prose pre > code')) {
    if (code.closest('.code-block')) continue;
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block';
    const pre = code.parentElement;
    pre.before(wrapper);
    wrapper.append(pre);
    const button = document.createElement('button');
    button.className = 'copy-button';
    button.dataset.action = 'copy';
    button.textContent = 'Copy';
    button.setAttribute('aria-label', 'Copy code block');
    wrapper.append(button);
  }
}

let renderedAddress;
function route({ keepScroll = false } = {}) {
  const { page, query, anchor } = locationParts();
  const address = `${page}?${query}`;
  const [, view, id, question] = page.split('/');
  if (anchor && renderedAddress === address && !keepScroll) {
    document.getElementById(decodeAnchor(anchor))?.scrollIntoView();
    return;
  }
  renderedAddress = address;
  clearInterval(timer);
  const section = view === 'lab' ? 'labs' : view === 'exam' ? 'exams' : view;
  for (const link of document.querySelectorAll('[data-nav]')) {
    if (link.dataset.nav === (section ? `/${section}` : '/')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (view === 'theory' && id === 'architecture' && main.querySelector('#architecture')) {
    const selected = selection(question, query);
    if (selected) return changeArchitecture(selected);
  }
  if (page === '/') overview();
  else if (page === '/lab-setup' || page === '/exam-details') guidePage(page);
  else if (view === 'theory') theory(id, question, query);
  else if (view === 'labs') {
    const params = new URLSearchParams(query);
    for (const key of Object.keys(filters)) filters[key] = params.get(key) ?? '';
    catalog();
  } else if (view === 'lab') {
    const lab = labs.find((item) => item.id === id);
    if (lab) reader(lab);
    else missing();
  } else if (view === 'reference') reference(id);
  else if (view === 'exams') examList();
  else if (view === 'exam') {
    const exam = exams.find((item) => item.id === id);
    if (exam) examPage(exam, question);
    else missing();
  } else missing();
  addCopyButtons();
  document.title = `${main.querySelector('h1')?.textContent ?? 'Study'} · CKA Field Guide`;
  if (anchor) document.getElementById(decodeAnchor(anchor))?.scrollIntoView();
  else if (!keepScroll) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

function decodeAnchor(anchor) {
  try { return decodeURIComponent(anchor); } catch { return anchor; }
}

main.addEventListener('submit', (event) => event.preventDefault());
main.addEventListener('input', ({ target }) => {
  if (target.form?.id !== 'filters') return;
  filters[target.name] = target.value;
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const hash = `#/labs${query.size ? `?${query}` : ''}`;
  history.replaceState(null, '', hash);
  updateResults();
});
main.addEventListener('change', ({ target }) => {
  if (target.id !== 'lab-status') return;
  state.progress[target.dataset.lab] = target.value;
  announcement.textContent = `Lab marked ${statuses[target.value].toLowerCase()}.`;
  persist();
});
main.addEventListener('click', async (event) => {
  const link = event.target.closest('a[href^="#"]:not([href^="#/"])');
  if (link) {
    event.preventDefault();
    const { page, query } = locationParts();
    location.hash = `${page}${query ? `?${query}` : ''}${link.hash}`;
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, number } = button.dataset;
  if (action === 'copy') {
    try {
      await navigator.clipboard.writeText(button.parentElement.querySelector('code').textContent);
      button.textContent = 'Copied';
      announcement.textContent = 'Code block copied.';
    } catch {
      button.textContent = 'Select to copy';
      const range = document.createRange();
      range.selectNodeContents(button.parentElement.querySelector('code'));
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      announcement.textContent = 'Clipboard unavailable. Code selected for manual copy.';
    }
    return;
  }
  if (action === 'reset-filters') {
    history.replaceState(null, '', '#/labs');
    route({ keepScroll: true });
    main.querySelector('input').focus();
    return;
  }
  const id = locationParts().page.split('/')[2];
  const exam = exams.find((item) => item.id === id);
  if (!exam) return;
  if (action === 'start-exam' || action === 'restart-exam') {
    if (action === 'restart-exam' && !confirm('Start a new attempt and replace the previous attempt and flags?')) return;
    state.attempts[id] = { deadline: Date.now() + exam.minutes * 60_000, flags: [], question: exam.questions[0].number };
    persist();
    const target = `#/exam/${id}`;
    if (location.hash === target) route();
    else location.hash = target;
  } else {
    const attempt = state.attempts[id];
    if (attemptMode(attempt) !== 'active') return route();
    if (action === 'finish-exam') {
      if (!confirm('Finish this attempt and unlock the solutions?')) return;
      attempt.finished = true;
    } else if (action === 'flag-question') {
      attempt.flags = attempt.flags.includes(number) ? attempt.flags.filter((flag) => flag !== number) : [...attempt.flags, number];
    }
    persist();
    route({ keepScroll: true });
    main.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
  }
});

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange', () => route());
route();
