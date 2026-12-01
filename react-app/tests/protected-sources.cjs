const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const manifest = require('./angular-baseline.json');
const root = path.resolve(__dirname, '../..');
for (const [file, expected] of Object.entries(manifest)) {
  assert.equal(
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, file)))
      .digest('hex'),
    expected,
    'Protected Angular/backend source changed: ' + file,
  );
}
console.log(
  `Protected source hashes passed: ${Object.keys(manifest).length} Angular/backend/configuration files unchanged since migration start.`,
);
