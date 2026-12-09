import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesContent = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'),
) as {
  entities: Record<string, { properties: Record<string, { maxLength?: number; pattern?: string }> }>;
  firestore: Record<string, unknown>;
};

test('firestore.rules enforces all Eight Pillars and covers every blueprint collection', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /isValidId\(/);
  assert.match(rulesContent, /isValidScanArchive\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidSignatureLibrary\(incoming\(\)\)/);
  assert.match(rulesContent, /existing\(\)\.status != 'archived'/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);

  // Every collection in firebase-blueprint.json has an explicit match block
  for (const pathKey of Object.keys(blueprint.firestore)) {
    const collectionName = pathKey.split('/').filter(Boolean)[0];
    assert.ok(
      rulesContent.includes(`match /${collectionName}/`),
      `Missing rules match block for collection: ${collectionName}`,
    );
  }
});

test('firestore.rules string length limits match firebase-blueprint.json maxLength constraints', () => {
  const archiveProps = blueprint.entities.ScanArchive.properties;
  assert.ok(rulesContent.includes(`data.siteName.size() <= ${archiveProps.siteName.maxLength}`));
  assert.ok(rulesContent.includes(`data.regionLabel.size() <= ${archiveProps.regionLabel.maxLength}`));
  assert.ok(rulesContent.includes(`data.notes.size() <= ${archiveProps.notes.maxLength}`));

  const libProps = blueprint.entities.SignatureLibrary.properties;
  assert.ok(rulesContent.includes(`data.name.size() <= ${libProps.name.maxLength}`));
});
