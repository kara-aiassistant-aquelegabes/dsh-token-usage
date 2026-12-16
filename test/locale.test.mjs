import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const LOCALES = ['en', 'pt', 'es', 'zh'];

test('the package ships metadata for en, pt, es and zh', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('package.json', ROOT), 'utf8'));
  assert.equal(manifest.version, '1.4.0');
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json');

  for (const locale of LOCALES) {
    const path = new URL(`locale/${locale}.json`, ROOT);
    assert.ok(fs.existsSync(path), `locale/${locale}.json exists`);
    const meta = JSON.parse(fs.readFileSync(path, 'utf8'));
    assert.equal(typeof meta?.meta?.title, 'string', `${locale} title`);
    assert.ok(meta.meta.title.length > 0, `${locale} title is not empty`);
    assert.equal(typeof meta?.meta?.description, 'string', `${locale} description`);
    assert.ok(meta.meta.description.length > 20, `${locale} description is long enough`);
  }

  assert.ok(!fs.existsSync(new URL('locale/pt-BR.json', ROOT)), 'the old pt-BR metadata file is gone');
});
