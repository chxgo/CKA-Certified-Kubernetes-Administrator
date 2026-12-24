import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import sanitizeHtml from 'sanitize-html';
import { loadContent } from './build.mjs';
import { components, connections, diagram, edgeId, highlight, panel, selection, steps } from './src/architecture.mjs';
import { attemptMode, matchingLabs, readState, storageKey } from './src/state.mjs';

const { labs, exams, domains, lessons, references, labSetup, examDetails } = await loadContent();
const lab = (id) => labs.find((item) => item.id === id);

test('discovers the current exercise catalog and distinguishes lab environments', () => {
  for (const id of ['01', '11', '33', '34']) assert.ok(lab(id));
  assert.equal(new Set(labs.map(({ id }) => id)).size, labs.length);
  assert.equal(lab('11').environment, 'kubeadm');
  assert.equal(lab('33').environment, 'local');
  assert.equal(lab('33').fields['Test record'], 'Not tested');
  assert.equal(lab('31').supplemental, true);
  assert.equal(domains.reduce((sum, domain) => sum + domain.weight, 0), 100);
});

test('loads the syllabus lessons in domain order with working practice and reference links', () => {
  assert.deepEqual(lessons.map(({ id, domain, weight }) => [id, domain, weight]), [
    ['1', 'Storage', 10],
    ['2', 'Troubleshooting', 30],
    ['3', 'Workloads & Scheduling', 15],
    ['4', 'Cluster Architecture', 25],
    ['5', 'Services & Networking', 20],
  ]);
  for (const lesson of lessons) {
    assert.ok(labs.some(({ domain }) => domain === lesson.domain));
    assert.match(lesson.html, /<h2 id="/);
    assert.match(lesson.html, /<pre><code/);
  }
  assert.match(lessons[0].html, /href="#\/lab\/12"/);
  assert.match(lessons[0].html, /href="#\/reference\/pvc\.yaml"/);
  assert.match(lessons[1].html, /href="https:\/\/[^"]+\/README\.md#troubleshooting-decision-flowchart"/);
  assert.match(lessons[4].html, /Gateway API/);
  assert.doesNotMatch(lessons[4].html, /CKA Domain Weight Distribution/);
});

test('imports the lab setup and only the requested exam details from the README', () => {
  assert.equal(labSetup.file, 'README.md#local-cluster-setup');
  assert.match(labSetup.html, /bash scripts\/init-cluster\.sh/);
  assert.match(labSetup.html, /kubectl config current-context/);
  assert.match(labSetup.html, /minikube start/);
  assert.match(labSetup.html, /href="#\/lab\/01"/);
  assert.doesNotMatch(labSetup.html, /CKA Exam Details/);

  assert.deepEqual([...examDetails.html.matchAll(/<h2 id="[^"]+">([^<]+)<\/h2>/g)].map((match) => match[1]), [
    'CKA Exam Details — Cost, Duration, Passing Score, Format (October 2026)',
    'How Much Does the CKA Exam Cost?',
    'CKA vs CKAD vs CKS — Which One Should You Take?',
    'CKA vs CKAD vs CKS Scope Architecture Diagram',
  ]);
  assert.equal([...examDetails.html.matchAll(/<table>/g)].length, 2);
  assert.doesNotMatch(examDetails.html, /language-mermaid/);
  const svg = Buffer.from(examDetails.diagram.split(',')[1], 'base64').toString();
  assert.match(svg, /^<svg /);
  assert.match(svg, /CKS — Security/);
  assert.match(svg, /required for/);
});

test('links to local references, keeps spoilers closed, and finds exercise-specific rubrics', () => {
  assert.match(lab('33').html, /href="#\/reference\/service\.yaml"/);
  assert.match(lab('33').html, /href="#\/lab\/19"/);
  assert.match(lab('33').html, /<details>\s*<summary>/);
  assert.doesNotMatch(lab('33').html, /<details[^>]*\sopen/);
  assert.ok(lab('33').html.indexOf('id="lab-requirements"') < lab('33').html.indexOf('id="setup"'));
  assert.match(lab('01').rubric, /can list, describe, and exec/i);
  assert.ok(references.some(({ id }) => id === 'service.yaml'));
});

test('highlights YAML fences and skeletons without changing the code text', async () => {
  assert.match(lab('01').html, /<code class="language-yaml"><span class="hljs-attr">apiVersion:<\/span>/);
  assert.match(lab('01').html, /<code class="language-bash">[^<]+/);

  const { file, html } = references.find(({ id }) => id === 'validatingadmissionpolicy.yaml');
  const source = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
  assert.match(html, /<span class="hljs-meta">---<\/span>/);
  assert.match(html, /&lt;= 10/);
  assert.equal(sanitizeHtml(html, { allowedTags: [] }),
    source.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
});

test('pairs every mock prompt with its solution and retains source versions and timing', () => {
  assert.ok(exams.length >= 2);
  for (const exam of exams) {
    assert.ok(exam.minutes > 0);
    assert.match(exam.title, /Kubernetes \d+\.\d+/);
    assert.equal(new Set(exam.questions.map(({ number }) => number)).size, exam.questions.length);
    assert.ok(exam.questions.every(({ html, answer }) => html && answer));
    assert.ok(exam.scoring);
  }
});

test('keeps the architecture diagram, walkthrough, and lab links consistent', () => {
  const ids = new Set(components.map(({ id }) => id));
  const edges = new Set(connections.map(({ from, to }) => edgeId(from, to)));
  assert.equal(ids.size, components.length);
  assert.ok(connections.every(({ from, to }) => ids.has(from) && ids.has(to)));
  for (const component of components) {
    assert.ok(highlight({ component: component.id }).edges.size, `${component.id} has no connections`);
    for (const id of component.labs) assert.ok(lab(id), `${component.id} links to missing lab ${id}`);
    assert.ok(diagram().includes(`data-node="${component.id}"`));
  }
  for (const step of steps) {
    assert.ok(step.nodes.every((id) => ids.has(id)));
    for (const [from, to] of step.edges) {
      assert.ok(edges.has(edgeId(from, to)), `${step.title} uses a missing connection`);
      assert.ok(step.nodes.includes(from) && step.nodes.includes(to));
    }
  }
});

test('resolves architecture links and escapes command placeholders', () => {
  assert.deepEqual(selection(), {});
  assert.deepEqual(selection('etcd'), { component: 'etcd' });
  assert.deepEqual(selection(undefined, 'step=3'), { step: 3 });
  assert.deepEqual(selection(undefined, 'step=99'), {});
  assert.equal(selection('unknown'), undefined);
  assert.match(panel({ component: 'pods' }, labs), /k describe pod &lt;pod&gt;/);
  assert.doesNotMatch(panel({ step: 1 }, labs), /data-control="back"/);
  assert.doesNotMatch(panel({ step: steps.length }, labs), /data-control="next"/);
});

test('combined catalog filters respect unknown metadata and saved review status', () => {
  const filters = { search: 'NodePort', domain: 'Services & Networking', time: '20', environment: 'local', status: 'revisit' };
  assert.deepEqual(matchingLabs(labs, filters, { '33': 'revisit' }).map(({ id }) => id), ['33']);
  assert.deepEqual(matchingLabs(labs, filters, {}), []);
  const unknown = { search: '', time: 'unknown' };
  assert.deepEqual(matchingLabs([{ title: 'Future lab' }, { minutes: 15 }], unknown, {}), [{ title: 'Future lab' }]);
});

test('saved attempts resume until the deadline and corrupted storage falls back to defaults', () => {
  const saved = { progress: { '33': 'complete' }, lastLab: '33', attempts: { '01': { deadline: 1000, flags: ['2'] } } };
  const restored = readState({ getItem: (key) => key === storageKey ? JSON.stringify(saved) : null });
  assert.deepEqual(restored, saved);
  assert.equal(attemptMode(restored.attempts['01'], 999), 'active');
  assert.equal(attemptMode(restored.attempts['01'], 1000), 'review');
  assert.equal(attemptMode({ ...restored.attempts['01'], finished: true }, 999), 'review');
  assert.equal(attemptMode(undefined), 'ready');
  assert.deepEqual(readState({ getItem: () => '{' }), readState());
});
