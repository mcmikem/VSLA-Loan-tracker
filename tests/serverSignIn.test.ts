import { describe, it, expect } from 'vitest';
import { derivePinVerifier } from '../src/utils/pin';
import { hashPin, verifyPin } from '../lib/_auth.js';

describe('the server can check every PIN format the app saves to it', () => {
  it('accepts the right PIN against the phone\u2019s verifier', () => {
    expect(verifyPin('4829', derivePinVerifier('4829'))).toBe(true);
  });
  it('refuses a wrong PIN against it', () => {
    expect(verifyPin('1111', derivePinVerifier('4829'))).toBe(false);
  });
  it('still accepts its own hashes', () => {
    expect(verifyPin('4829', hashPin('4829'))).toBe(true);
  });
  it('never accepts the stored string itself as a PIN', () => {
    const stored = derivePinVerifier('4829');
    expect(verifyPin(stored, stored)).toBe(false);
  });
});
