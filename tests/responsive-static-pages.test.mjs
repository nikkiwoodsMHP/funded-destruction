import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const paths = [
  'public/education/index.html',
  'public/education/ogoniland-student/index.html',
  'public/education/ogoniland-instructor/index.html',
  'public/evidence-desk/index.html',
  'public/evidence-desk/submit/index.html'
];
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('education and evidence preview pages expose keyboard skip links and named navigation', () => {
  for (const p of paths) {
    const html = read(p);
    assert.match(html, /<body>\s*<a class="skip-link" href="#main">Skip to content<\/a>/, p);
    assert.match(html, /<main id="main" tabindex="-1"(?:\s[^>]*)?>/, p);
    assert.match(html, /<nav aria-label="Main navigation">/, p);
    assert.match(html, /:focus-visible\{outline:3px solid/, p);
  }
});
test('static preview heading styles allow word wrapping and narrow sizing', () => {
  for (const p of paths) {
    const html = read(p);
    assert.match(html, /h1,h2,h3\{overflow-wrap:anywhere\}/, p);
    assert.match(html, /@media\(max-width:400px\)\{h1\{font-size:clamp\(29px,9\.5vw,36px\)\}/, p);
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/, p);
  }
});
test('submission form remains disabled and does not declare a transmitting action', () => {
  const html = read(paths[4]);
  const form = html.match(/<form\b[^>]*>(.*?)<\/form>/s)?.[0];
  assert.ok(form);
  assert.doesNotMatch(form, /<form[^>]+\b(action|method)=/i);
  const controls = form.match(/<(input|select|textarea|button)\b[^>]*>/gi);
  assert.equal(controls.length, 4);
  for (const control of controls) assert.match(control,/\bdisabled(?:\s|>)/);
});
