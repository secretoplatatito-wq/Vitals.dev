import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowlistedOwnerEmail,
  isVerifiedOwnerEmail,
  parseOwnerAdminEmails,
} from './ownerAccess';

test('parseOwnerAdminEmails includes all default owner emails case-insensitively plus env overrides', () => {
  const list = parseOwnerAdminEmails('extra@example.com,  Second@Example.COM ', 'primary@example.com');
  assert.equal(list.has('yuangamesepic@gmail.com'), true);
  assert.equal(list.has('cyberrobotyuanx@gmail.com'), true);
  assert.equal(list.has('retroplasmman@gmail.com'), true);
  assert.equal(list.has('extra@example.com'), true);
  assert.equal(list.has('second@example.com'), true);
  assert.equal(list.has('primary@example.com'), true);
});

test('isVerifiedOwnerEmail grants access only when email is verified and allowlisted', () => {
  const list = parseOwnerAdminEmails();
  assert.equal(isVerifiedOwnerEmail('Retroplasmman@gmail.com', true, list), true);
  assert.equal(isVerifiedOwnerEmail('yuangamesepic@gmail.com', true, list), true);
  assert.equal(isVerifiedOwnerEmail('cyberrobotyuanx@gmail.com', true, list), true);
  // Unverified emails MUST be rejected
  assert.equal(isVerifiedOwnerEmail('yuangamesepic@gmail.com', false, list), false);
  // Non-allowlisted verified emails MUST be rejected
  assert.equal(isVerifiedOwnerEmail('randomuser@gmail.com', true, list), false);
  // Display name-like values MUST be rejected
  assert.equal(isVerifiedOwnerEmail('Yuan', true, list), false);
  assert.equal(isAllowlistedOwnerEmail('Retroplasmman@gmail.com', list), true);
  assert.equal(isAllowlistedOwnerEmail('other@gmail.com', list), false);
});
