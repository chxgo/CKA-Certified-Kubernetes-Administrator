import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { posix as path } from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderMermaid } from 'beautiful-mermaid';
import hljs from 'highlight.js/lib/core';
import yaml from 'highlight.js/lib/languages/yaml';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', import.meta.url);
const github = 'https://github.com/theplatformlab/CKA-Certified-Kubernetes-Administrator';
hljs.registerLanguage('yaml', yaml);
const highlightYaml = (source) => hljs.highlight(source, { language: 'yaml' }).value;
const markdown = new MarkdownIt({
  html: true,
  highlight: (source, language) => /^ya?ml$/i.test(language) ? highlightYaml(source) : '',
});
const read = (file) => readFile(new URL(file, root), 'utf8');
const guideFile = 'README.md';
const labSetupHeading = 'Local Cluster Setup';
const examHeadings = [
  'CKA Exam Details — Cost, Duration, Passing Score, Format',
  'How Much Does the CKA Exam Cost?',
  'CKA vs CKAD vs CKS — Which One Should You Take?',
  'CKA vs CKAD vs CKS Scope Architecture Diagram',
];
const docs = {
  'cheat-sheet': 'cheatsheet/cka-cheatsheet.md',
  'exam-cheat-sheet': 'cheatsheet/cka-exam-cheat-sheet.md',
  troubleshooting: 'troubleshooting/README.md',
  templates: 'TEMPLATES.md',
  strategy: 'EXAM_STRATEGY.md',
  grading: 'GRADING.md',
  'exam-guide': 'mock-exams/README.md',
};

export const slug = (title) => title.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');

function createRenderer(routes) {
  return (tokens, file) => {
    const usedIds = new Set();
    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      if (token.type === 'heading_open') {
        const base = slug(tokens[index + 1].content) || 'section';
        let id = base;
        for (let suffix = 1; usedIds.has(id); suffix++) id = `${base}-${suffix}`;
        usedIds.add(id);
        token.attrSet('id', id);
      }
      for (const child of token.children ?? []) {
        if (child.type !== 'link_open') continue;
        const href = child.attrGet('href');
        if (!href || /^[\w+.-]+:|^\/\//.test(href)) continue;
        const [target, anchor] = href.split('#');
        // README fragments outside the imported excerpts link back to the source.
        if (!target && file !== 'README.md') continue;
        const resolved = target ? path.normalize(path.join(path.dirname(file), target)).replace(/\/$/, '') : file;
        const suffix = anchor ? `#${anchor}` : '';
        const page = resolved === guideFile && anchor ? undefined : routes.get(resolved);
        const route = routes.get(`${resolved}${suffix}`) ?? (page ? `${page}${suffix}` : undefined);
        child.attrSet('href', route ?? `${github}/blob/main/${resolved}${suffix}`);
      }
    }
    return sanitizeHtml(markdown.renderer.render(tokens, markdown.options, {}), {
      allowedTags: [...sanitizeHtml.defaults.allowedTags, 'details', 'summary', 's', 'del'],
      allowedAttributes: { a: ['href', 'title'], code: ['class'], 'h1': ['id'], 'h2': ['id'],
        'h3': ['id'], 'h4': ['id'], 'h5': ['id'], 'h6': ['id'] },
      allowedClasses: { span: ['hljs-attr', 'hljs-string', 'hljs-number', 'hljs-literal',
        'hljs-comment', 'hljs-meta', 'hljs-bullet', 'hljs-type', 'hljs-template-variable'] },
    });
  };
}

// Split only on actual, top-level Markdown headings, never on lines in code fences.
function sections(tokens, level = 'h2') {
  const starts = tokens.flatMap((token, index) =>
    token.type === 'heading_open' && token.tag === level && token.level === 0 ? [index] : []);
  return starts.map((start, index) => ({
    title: tokens[start + 1].content,
    body: tokens.slice(start + 3, starts[index + 1]),
    tokens: tokens.slice(start, starts[index + 1]),
  }));
}

export async function loadContent() {
  const directories = (await readdir(new URL('exercises/', root), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^\d+-/.test(entry.name))
    .map((entry) => entry.name).sort((left, right) => parseInt(left) - parseInt(right));
  const skeletons = (await readdir(new URL('skeletons/', root))).filter((file) => file.endsWith('.yaml')).sort();
  const mockFiles = (await readdir(new URL('mock-exams/', root))).filter((file) => /^MOCK-EXAM-\d+\.md$/.test(file)).sort();
  const routes = new Map([['exercises', '#/labs'], ['exercises/README.md', '#/labs'], ['README.md', '#/'],
    ['mock-exams', '#/exams'], ['skeletons', '#/reference'], ['skeletons/README.md', '#/reference']]);
  for (const [key, file] of Object.entries(docs)) {
    routes.set(file, `#/reference/${key}`);
    if (file.endsWith('/README.md')) routes.set(path.dirname(file), `#/reference/${key}`);
  }
  for (const directory of directories) {
    const base = `exercises/${directory}`;
    const route = `#/lab/${directory.split('-')[0]}`;
    routes.set(base, route);
    routes.set(`${base}/README.md`, route);
  }
  for (const file of skeletons) routes.set(`skeletons/${file}`, `#/reference/${file}`);
  for (const file of mockFiles) {
    const id = file.match(/\d+/)[0];
    routes.set(`mock-exams/${file}`, `#/exam/${id}`);
    routes.set(`mock-exams/${file.replace('.md', '-SOLUTIONS.md')}`, `#/exam/${id}`);
  }

  const render = createRenderer(routes);
  const index = await read('exercises/README.md');
  const rows = new Map([...index.matchAll(/^\|\s*(\d+)\s*\|\s*\[([^\]]+)\]\([^)]+\)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*(\d+)\s*min\s*\|/gm)]
    .map(([, id, title, domain, difficulty, minutes]) => [id, {
      domain: domain.trim(), difficulty: difficulty.trim(), minutes: Number(minutes),
      supplemental: /supplemental/i.test(title) || domain.trim() === 'Supplemental',
    }]));
  const domains = [...index.matchAll(/^\|\s*([^|]+?)\s*\|\s*(\d+)%\s*\|\s*[\d, ]+\|/gm)]
    .map(([, name, weight]) => ({ name, weight: Number(weight) }));
  const guideSections = sections(markdown.parse(await read(guideFile), {}));
  const guideSection = (prefix) => {
    const section = guideSections.find(({ title }) => title === prefix || title.startsWith(`${prefix} (`));
    if (!section) throw new Error(`Missing ${prefix} in ${guideFile}`);
    return section;
  };
  const guideSource = (title) => `${guideFile}#${slug(title)}`;
  const setup = guideSection(labSetupHeading);
  const examSections = examHeadings.map(guideSection);
  routes.set(guideSource(setup.title), '#/lab-setup');
  for (const { title } of examSections) {
    routes.set(guideSource(title), `#/exam-details#${slug(title)}`);
  }
  const setupBody = setup.body.at(-1)?.type === 'hr' ? setup.body.slice(0, -1) : setup.body;
  const labSetup = {
    file: guideSource(setup.title),
    html: render(setupBody, guideFile),
  };
  const scope = examSections.at(-1);
  const diagram = scope.body.find((token) => token.type === 'fence' && token.info === 'mermaid');
  if (!diagram) throw new Error(`Missing Mermaid diagram in ${guideSource(scope.title)}`);
  const svg = await renderMermaid(diagram.content, {
    bg: '#fff', fg: '#17253e', accent: '#1749ae', font: 'system-ui',
  });
  const examDetails = {
    file: guideSource(examSections[0].title),
    html: render(examSections.flatMap(({ tokens }) => tokens.filter((token) => token !== diagram && token.type !== 'hr')), guideFile),
    diagram: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
  };

  const syllabus = guideSection('CKA Syllabus Breakdown');
  const lessons = sections(syllabus.body, 'h3').map(({ title, body }) => {
    const match = title.match(/^Domain (\d+) — (.+) \((\d+)%\)$/);
    if (!match) throw new Error(`Invalid syllabus domain heading: ${title}`);
    const [, id, name, weight] = match;
    // The exercise index uses a shorter label for Cluster Architecture.
    const domain = domains.find((entry) => name === entry.name || name.startsWith(`${entry.name},`));
    if (!domain) throw new Error(`No exercise domain for syllabus heading: ${title}`);
    for (const token of body) {
      if (/^heading_(open|close)$/.test(token.type) && /^h[4-6]$/.test(token.tag)) {
        token.tag = `h${Number(token.tag[1]) - 2}`;
      }
    }
    return { id, name, weight: Number(weight), domain: domain.name, file: guideSource(title),
      html: render(body, guideFile) };
  });
  const gradingTokens = markdown.parse(await read(docs.grading), {});
  const rubrics = sections(gradingTokens).find((section) => section.title === 'Exercise-by-Exercise Rubric');
  const gradingSections = rubrics ? sections(rubrics.body, 'h3') : [];
  const labs = await Promise.all(directories.map(async (directory) => {
    const id = directory.split('-')[0];
    const file = `exercises/${directory}/README.md`;
    const source = await read(file);
    const tokens = markdown.parse(source, {});
    const title = tokens[1]?.content.replace(/^Exercise\s+\d+\s*[—–:-]\s*/, '') ?? directory;
    const overview = tokens.find((token, index) => token.type === 'inline' && tokens[index - 1]?.type === 'paragraph_open' && token.level === 1);
    const requirements = sections(tokens).find((section) => section.title === 'Lab Requirements');
    const fields = {};
    for (const token of requirements?.body ?? []) {
      const field = token.type === 'inline' && token.content.match(/^(Cluster|Components|Access|Test record):\s*(.+)/);
      if (field) fields[field[1]] = field[2];
    }
    const cluster = fields.Cluster ?? '';
    let environment = 'unknown';
    if (/multi.node|kubeadm|virtual machine|\bVMs?\b/i.test(cluster)) environment = 'kubeadm';
    else if (/kind|minikube|single.node/i.test(cluster)) environment = 'local';
    else if (cluster) environment = 'specific';
    const rubric = gradingSections.find((section) => section.title.match(/^Exercise (\d+)/)?.[1] === id);
    return {
      id, title, environment, fields, file, ...rows.get(id),
      description: overview?.content ?? '',
      html: render(tokens.slice(3), file),
      rubric: rubric ? render(rubric.body, docs.grading) : '',
    };
  }));

  const references = await Promise.all(Object.entries(docs).map(async ([id, file]) => {
    const tokens = markdown.parse(await read(file), {});
    return { id, file, title: tokens[1].content, html: render(tokens.slice(3), file) };
  }));
  for (const id of skeletons) {
    const file = `skeletons/${id}`;
    const code = highlightYaml(await read(file));
    references.push({ id, file, title: id, html: `<pre><code class="language-yaml">${code}</code></pre>` });
  }

  const exams = await Promise.all(mockFiles.map(async (name) => {
    const file = `mock-exams/${name}`;
    const solutions = file.replace('.md', '-SOLUTIONS.md');
    const source = await read(file);
    const tokens = markdown.parse(source, {});
    const answers = sections(markdown.parse(await read(solutions), {}));
    const questions = sections(tokens).flatMap((section) => {
      const match = section.title.match(/^Question (\d+):\s*(.+)/);
      if (!match) return [];
      const [, number, title] = match;
      const answer = answers.find((item) => item.title.match(/^Solution (\d+):/)?.[1] === number);
      if (!answer) throw new Error(`No solution for question ${number} in ${file}`);
      return [{ number, title, html: render(section.body, file), answer: render(answer.body, solutions) }];
    });
    const minutes = Number(source.match(/^Duration:.*\((\d+) minutes\)/m)?.[1]);
    if (!questions.length || !minutes) throw new Error(`Missing duration or questions in ${file}`);
    const scoring = answers.find((section) => section.title === 'Overall Scoring');
    return {
      id: name.match(/\d+/)[0], title: tokens[1].content, file, minutes, questions,
      scoring: scoring ? render(scoring.body, solutions) : '',
    };
  }));
  const bootstrap = await read('scripts/init-cluster.sh');
  const labVersion = bootstrap.match(/KUBE_VERSION:-([^}]+)/)?.[1] ?? 'Version unknown';
  return { labs, domains, lessons, references, exams, labSetup, examDetails, labVersion, github };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const content = await loadContent();
  await mkdir(dist, { recursive: true });
  await copyFile(new URL(docs['exam-cheat-sheet'], root), new URL('cka-exam-cheat-sheet.md', dist));
  for (const file of ['index.html', 'app.mjs', 'architecture.mjs', 'styles.css', 'state.mjs', 'favicon.svg']) {
    await copyFile(new URL(`src/${file}`, import.meta.url), new URL(file, dist));
  }
  await writeFile(new URL('content.mjs', dist), `export default ${JSON.stringify(content)};\n`);
  console.log(`Built ${content.labs.length} labs and ${content.exams.length} mock exams in study-app/dist/`);
}
