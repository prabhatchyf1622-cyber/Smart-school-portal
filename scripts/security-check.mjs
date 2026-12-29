import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['apps', 'packages', 'scripts'];
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.next', '.expo', 'data', 'uploads', 'coverage']);

const RULES = [
  {
    name: 'Dangerous eval/Function usage',
    regex: /\b(eval|new\s+Function)\s*\(/g,
    allowInTest: false
  },
  {
    name: 'dangerouslySetInnerHTML usage',
    regex: /dangerouslySetInnerHTML/g,
    allowInTest: false
  },
  {
    name: 'Hardcoded JWT or fallback secret literal',
    regex: /jwt\.(sign|verify)\([^)]*['"`][A-Za-z0-9!@#$%^&*_-]{12,}['"`]/g,
    allowInTest: false
  },
  {
    name: 'Hardcoded plaintext demo password assignment in source',
    regex: /DEMO_(DIRECTOR|ADMIN|TEACHER|PARENT|STUDENT)_PASSWORD\s*\?\?\s*['"`][^'"`]+['"`]/g,
    allowInTest: false
  }
];

function walk(dirPath, out) {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs|sql)$/.test(entry.name)) {
      out.push(full);
    }
  }
}

const files = [];
for (const d of SCAN_DIRS) {
  walk(path.join(ROOT, d), files);
}

const findings = [];
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (rel === 'scripts/security-check.mjs') continue;
  const content = fs.readFileSync(file, 'utf8');
  const isTest = rel.includes('/test/') || rel.endsWith('.test.ts') || rel.endsWith('.test.tsx');

  for (const rule of RULES) {
    if (isTest && rule.allowInTest) continue;
    const matches = content.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ file: rel, rule: rule.name, count: matches.length });
    }
  }
}

// Verify .env is not committed / tracked if git is present
if (fs.existsSync(path.join(ROOT, '.gitignore'))) {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const reqPattern of ['.env', 'node_modules/', 'uploads/', '*.db']) {
    if (!gitignore.includes(reqPattern)) {
      findings.push({ file: '.gitignore', rule: `Missing required ignore pattern: ${reqPattern}`, count: 1 });
    }
  }
}

if (findings.length > 0) {
  console.error('Security check FAILED:', JSON.stringify(findings, null, 2));
  process.exit(1);
}

console.info(`Security check PASSED across ${files.length} source files.`);
