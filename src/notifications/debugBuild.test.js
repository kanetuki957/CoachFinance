import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDebugBuild } from './debugBuild.js';

const environment = (overrides = {}) => ({
  isNative: () => true,
  getPlatform: () => 'android',
  getBuildInfo: async () => ({ debuggable: true }),
  webDevelopment: false,
  ...overrides,
});

test('Android build type controls debug access independently of the Vite mode', async () => {
  assert.equal(await resolveDebugBuild(environment()), true);
  assert.equal(await resolveDebugBuild(environment({ webDevelopment: true, getBuildInfo: async () => ({ debuggable: false }) })), false);
  assert.equal(await resolveDebugBuild(environment({ getBuildInfo: async () => ({ debuggable: 'true' }) })), false);
});

test('unsupported platforms and any detection failure fail closed', async () => {
  assert.equal(await resolveDebugBuild(environment({ getPlatform: () => 'ios' })), false);
  assert.equal(await resolveDebugBuild(environment({ isNative: () => { throw new Error('platform error'); } })), false);
  assert.equal(await resolveDebugBuild(environment({ isNative: () => undefined, webDevelopment: true })), false);
  assert.equal(await resolveDebugBuild(environment({ getPlatform: () => { throw new Error('platform error'); } })), false);
  assert.equal(await resolveDebugBuild(environment({ getBuildInfo: async () => { throw new Error('plugin error'); } })), false);
  assert.equal(await resolveDebugBuild(environment({ getBuildInfo: async () => null })), false);
});

test('web debug access follows the Vite development flag', async () => {
  assert.equal(await resolveDebugBuild(environment({ isNative: () => false, webDevelopment: true })), true);
  assert.equal(await resolveDebugBuild(environment({ isNative: () => false, webDevelopment: false })), false);
});
