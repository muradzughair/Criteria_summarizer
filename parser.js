// Reads the text of a BTEC assignment brief and turns it into:
//   title, due date, P/M/D criteria, a short summary, and tasks for each criterion.
// Everything runs in the browser. It picks sentences out of the brief; it does not invent text.

// What each command verb asks for
const VERBS = {
  analyse: { means: 'Break the topic into parts and show how they connect or affect each other.' },
  analyze: { means: 'Break the topic into parts and show how they connect or affect each other.' },
  apply: { means: 'Use the knowledge or method on a real case.' },
  assess: { means: 'Weigh up the points and decide which matter most.' },
  compare: { means: 'Show what is similar and what is different.' },
  define: { means: 'Give the exact meaning.' },
  demonstrate: { means: 'Show that you can do it, with evidence.' },
  describe: { means: 'Give a clear picture with the main features and details.' },
  design: { means: 'Produce a plan that shows how it will work and meet the need.' },
  develop: { means: 'Build it up in stages and show how it improved.' },
  discuss: { means: 'Cover different sides of the topic, with reasons and examples.' },
  evaluate: { means: 'Judge strengths and weaknesses with evidence, then reach a conclusion.' },
  examine: { means: 'Look closely at the details and say what they show.' },
  explain: { means: 'Say how or why, with reasons.' },
  identify: { means: 'Name the main points or features.' },
  illustrate: { means: 'Make it clear with examples or diagrams.' },
  implement: { means: 'Build it and show that it works.' },
  investigate: { means: 'Research it and report what you found.' },
  justify: { means: 'Give reasons and evidence for your choices.' },
  outline: { means: 'Give the main points without much detail.' },
  plan: { means: 'Set out the steps, order and resources.' },
  produce: { means: 'Create the item the criterion asks for.' },
  recommend: { means: 'Suggest what to do and give reasons.' },
  review: { means: 'Look back at the work and judge how well it did.' },
  run: { means: 'Execute it and keep evidence of the result.' },
  test: { means: 'Check it against what you expected and record the results.' },
  verify: { means: 'Prove it is correct by checking it against evidence.' }
};

const FINAL = [
  'Check that every criterion is covered in your work',
  'Check your references',
  'Proofread the whole document',
  'Read the submission rules in the brief again',
  'Sign the declaration form if your brief asks for one'
];

// Words that start an instruction in a brief
const ACTIONS = new Set(('add analyse analyze apply assess attach build calculate carry choose collect commit compare complete configure connect ' +
  'consider create critically define deliver demonstrate deploy describe design determine develop discuss document draw ensure evaluate examine ' +
  'explain explore generate give identify illustrate implement include install interrupt interview investigate justify link list load make measure ' +
  'model monitor organise organize outline perform plan prepare present produce propose protect provide rank read recommend record recover reflect ' +
  'research retrieve review run select set show sign state submit suggest summarise summarize support test trace use verify write').split(' '));

const COMMON = new Set(('the and for with that this from into your you are not any all each its their them than then can will may has have which who ' +
  'what how why where when against between including include based using use used one two three must should also such show showing').split(' '));

const firstWord = s => (s.match(/[A-Za-z]+/) || [''])[0].toLowerCase();
const isAction = s => { const w = firstWord(s); return ACTIONS.has(w) || (w.length > 4 && [...ACTIONS].some(a => a.startsWith(w))); }; // also accepts cut-off words such as "Documen"
const stem = w => w.replace(/(ations?|ings?|ion|ies|ed|es|s|e|y)$/, '');
const wordsOf = s => [...new Set((s.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || []).filter(w => !COMMON.has(w)).map(stem))];

// Page headers and footers repeat, and form reference lines carry no meaning
function cleanLines(text) {
  const lines = text.replace(/\r/g, '').replace(/[\u00a0\t]/g, ' ').split('\n').map(l => l.replace(/ {2,}/g, ' ').trim());
  return lines.filter(l => !/^[-_=.\s]{5,}$/.test(l) &&
    !/^[A-Z]{2,5}-\d+(-\d+)*,? ?Rev\.?.*$/i.test(l) &&
    !/^page \d+( of \d+)?$/i.test(l));
}

function readDate(s) {
  let m = s.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/), y, mo, d;
  if (m) [d, mo, y] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)? (?:of )?([A-Za-z]{3,9}),? (\d{4})\b/))) {
    mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].slice(0, 3).toLowerCase()) / 3 + 1;
    [d, y] = [+m[1], +m[3]];
  }
  if (!y || !Number.isInteger(mo) || mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// Value written after a form label, on the same line or the next one
function fieldValue(lines, label, accept) {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(label);
    if (!m) continue;
    const same = lines[i].slice(m[0].length).replace(/^[\s:]+/, '').trim();
    if (same) { if (accept(same)) return same; continue; }
    const next = lines.slice(i + 1).find(Boolean) || '';
    if (accept(next)) return next;
  }
  return '';
}

function readCriteria(lines) {
  const found = new Map();
  const stop = /^(LO ?\d|Learning (Outcome|Aim)|Pass\b.*\bMerit\b|(Pass|Merit|Distinction)$|Activity \d|Task \d|Student|Assessor|Grad(e|ing)|Signature|Feedback|\d+\.\d+ )/i;
  let code = null, text = '';
  const keep = () => {
    text = text.trim();
    if (code && /[a-z]{3}/i.test(text) && !/^([PMD]\d{1,2}\b[\s,]*)+$/.test(text) && text.length > (found.get(code) || '').length) found.set(code, text);
    code = null; text = '';
  };
  for (const line of lines) {
    const m = line.match(/^(?:[A-Z]{1,2}\.)?([PMD]) ?(\d{1,2})\b[\s.:)\-\u2013]*(.*)$/);
    if (m) { keep(); code = m[1] + +m[2]; text = m[3]; }
    else if (!code) continue;
    else if (!line) { if (text) keep(); continue; }
    else if (stop.test(line)) { keep(); continue; }
    else text += ' ' + line;
    if (/[.;]$/.test(text)) keep();
  }
  keep();
  return [...found].map(([code, text]) => ({ code, text }));
}

// Joins wrapped lines back together and returns separate sentences or list items
function sentences(lines) {
  const longest = Math.max(...lines.map(l => l.length), 1), items = [];
  let fresh = true, last = 0;
  for (const line of lines) {
    if (!line) { fresh = true; continue; }
    const bullet = /^[-\u2022\u25cf\u25aa\u2013*\uf0b7o] /.test(line);
    if (fresh || bullet || last < longest * .7) items.push(line.replace(/^[-\u2022\u25cf\u25aa\u2013*\uf0b7o] /, ''));
    else items[items.length - 1] += ' ' + line;
    fresh = false; last = line.length;
  }
  return items.flatMap(t => t.replace(/ +/g, ' ').split(/(?<=[.!?]) (?=[A-Z])/)).map(s => s.trim()).filter(s => /[a-z]{2}/i.test(s));
}

// "Record a run, Interrupt it, Recover it" holds three instructions
const splitActions = s => s.split(/(?<=[,)]) (?=[A-Z][a-z]+ )/).reduce((out, part) => {
  if (!out.length || isAction(part)) out.push(part); else out[out.length - 1] += ' ' + part;
  return out;
}, []).map(p => p.replace(/,$/, ''));

// Numbered parts (1.1, 1.2...) of the brief, or whole activities when it has no numbered parts
function readParts(lines) {
  const collect = (start, end) => {
    const parts = []; let now = null;
    for (const line of lines) {
      const m = line.match(start);
      if (m) { now = { ref: m[1], lines: [m[2]] }; parts.push(now); }
      else if (end.test(line)) now = null;
      else if (now) now.lines.push(line);
    }
    return parts;
  };
  const end = /^(Learning Outcomes?\b.*(Criteria|Pass)|Assessment Criteria|LO ?\d|[PMD] ?\d{1,2}\b)/i;
  let parts = collect(/^(\d{1,2}\.\d{1,2})\.?\)? +([A-Z].*)$/, new RegExp(end.source + '|^(Activity|Task|Part|Section) \\d', 'i'));
  if (!parts.length) parts = collect(/^((?:Activity|Task|Part) \d{1,2})\b[\s:.\-\u2013]*(.*)$/i, end);
  return parts.map(p => {
    const tasks = [], notes = [];
    let list = false;
    // Items after a line such as "covering:" belong to that instruction
    for (const s of sentences(p.lines)) {
      const clean = s.replace(/^(please note|note):? */i, '');
      if (clean === s && (list || !tasks.length || isAction(s) || /^(Using|Why|How|What)\b/.test(s))) tasks.push(...splitActions(s));
      else notes.push(clean[0].toUpperCase() + clean.slice(1));
      if (/:$/.test(s)) list = true;
    }
    return { ref: p.ref, tasks, notes, all: p.lines.join(' ') };
  });
}

// Gives each part of the brief to the criterion it shares the most distinctive words with
function matchParts(crit, parts) {
  const docs = [...crit.map(c => c.text), ...parts.map(p => p.all)].map(wordsOf), seen = {};
  docs.flat().forEach(w => { seen[w] = (seen[w] || 0) + 1; });
  const weight = w => Math.log(1 + docs.length / seen[w]) ** 2;
  const size = d => Math.sqrt(d.reduce((n, w) => n + weight(w), 0)) || 1;
  const pairs = [];
  crit.forEach((c, i) => parts.forEach((p, j) => {
    const a = docs[i], b = docs[crit.length + j];
    let score = a.filter(w => b.includes(w)).reduce((n, w) => n + weight(w), 0) / size(a) / size(b);
    if (firstWord(c.text) === firstWord(p.all)) score += .12;
    if (/critically/i.test(c.text) !== /critically|evaluate/i.test(p.all)) score -= .12;
    if (new RegExp(`\\b${c.code}\\b`).test(p.all)) score += 5;
    pairs.push({ i, j, score });
  }));
  pairs.sort((x, y) => y.score - x.score);
  const got = crit.map(() => []), used = new Set();
  // First one part per criterion, then any parts left over
  for (const { i, j, score } of pairs) if (score > .12 && !used.has(j) && !got[i].length) { got[i].push(j); used.add(j); }
  for (const { i, j, score } of pairs) if (score > .12 && !used.has(j)) { got[i].push(j); used.add(j); }
  return crit.map((c, i) => {
    const mine = got[i].sort((a, b) => a - b).map(j => parts[j]);
    return mine.length ? { ...c, brief: { ref: mine.map(p => p.ref).join(', '), tasks: mine.flatMap(p => p.tasks), notes: mine.flatMap(p => p.notes) } } : c;
  });
}

// Short sections for the top of the page: role, what to hand in, data, options to choose from
function readAbout(lines) {
  const about = [], end = /^(Activity|Task|Part) \d|^\d+\.\d+ |^Learning Outcomes?\b|^LO ?\d|^[PMD]\d/i;
  let now = null;
  for (const line of lines) {
    const head = line.match(/^([A-Z][A-Za-z &\/'\u2019]{2,45}):$/);
    if (/following guidelines:?$/i.test(line)) { now = { title: 'What to hand in', lines: [] }; about.push(now); }
    else if (end.test(line)) now = null;
    else if (head && !/\b(No|Name|Code|Date|Title)$/i.test(head[1])) { now = { title: head[1], lines: [] }; about.push(now); }
    else if (now) now.lines.push(line);
  }
  return about.map(s => ({ title: s.title, items: sentences(s.lines).slice(0, 12) })).filter(s => s.items.length);
}

function parseBrief(text) {
  const lines = cleanLines(text);
  const isValue = s => !/^(Assignment|Submission|Issue|Student|Learning|Unit|Course)\b.*:?$/.test(s) || /\d/.test(s);
  const title = fieldValue(lines, /^(Assignment|Project) (Title|Name)\b/i, s => !/^(Assignment Ref|Submission|Issue|Student|Learning)/i.test(s)) ||
    fieldValue(lines, /^(HTU )?(Course|Unit) (Number and Title|Name|Title)\b/i, isValue);
  const due = readDate(fieldValue(lines, /^(Final )?(Submission|Due|Hand[- ]?in) (Date|Deadline)\b|^Deadline\b/i, s => !!readDate(s)));
  return { title, due, crit: matchParts(readCriteria(lines), readParts(lines)), about: readAbout(lines) };
}

// Tasks for one criterion: the brief's own instructions if there are any, otherwise general steps
function makeSteps(text, brief) {
  const verbs = [];
  for (const m of text.matchAll(/(?:^|[.;,] (?:and )?| and )(?:critically )?([a-z]+)/gi)) {
    const v = m[1].toLowerCase();
    if (Object.hasOwn(VERBS, v) && !verbs.includes(v) && (!m.index || /^ (a|an|the|its|your|their|how|why|which|what|improvements|dbt)\b/i.test(text.slice(m.index + m[0].length)))) verbs.push(v);
  }
  if (brief?.tasks.length) return { verbs, steps: brief.tasks };
  return { verbs, steps: [
    'Read the criterion and underline the key words',
    'Collect the notes, sources or evidence you need',
    /^(design|implement|produce|develop|run|test|create|build)/i.test(text) ? 'Do the practical work and save evidence' : 'Write a first draft of this section',
    'Check your work against the words of the criterion'
  ] };
}
