import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveDisplayName, formatFirebaseAuthError } from './auth';

test('formatFirebaseAuthError maps common popup and domain errors to clear messages', () => {
  assert.match(formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }), /closed/i);
  assert.match(formatFirebaseAuthError({ code: 'auth/popup-blocked' }), /blocked/i);
  assert.match(formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }), /authorized/i);
  assert.match(formatFirebaseAuthError({ code: 'auth/network-request-failed' }), /network/i);
  assert.equal(formatFirebaseAuthError(new Error('Custom error')), 'Custom error');
  assert.match(formatFirebaseAuthError(null), /could not complete sign-in/i);
});

test('deriveDisplayName prefers displayName and formats email fallback cleanly', () => {
  assert.equal(deriveDisplayName('Elena Rostova', 'elena@example.com'), 'Elena Rostova');
  assert.equal(deriveDisplayName('', 'alex.morgan@example.com'), 'Alex Morgan');
  assert.equal(deriveDisplayName(null, 'j_doe-1@example.com'), 'J Doe 1');
  assert.equal(deriveDisplayName('', ''), 'CipherPol User');
});
