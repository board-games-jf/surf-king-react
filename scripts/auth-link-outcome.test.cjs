'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classifyLink } = require('./auth-link-outcome.cjs');

const guest = { id: 'guest-a', is_anonymous: true, identities: [] };
const linked = { id: 'guest-a', is_anonymous: false, identities: [{ provider: 'google' }] };
const cases = [
    ['same subject with permanent Google identity', 'guest-a', linked, false, 'linked'],
    ['guest unchanged without confirmed rejection', 'guest-a', guest, false, 'pending'],
    ['guest unchanged after rejection/cancellation', 'guest-a', guest, true, 'preserved'],
    ['different permanent subject', 'guest-a', { ...linked, id: 'google-b' }, false, 'blocked'],
    ['different anonymous subject', 'guest-a', { ...guest, id: 'guest-b' }, true, 'blocked'],
    ['no verified session', 'guest-a', null, false, 'blocked'],
    ['missing expected subject', '', linked, false, 'blocked'],
    ['permanent without Google identity', 'guest-a', { ...linked, identities: [] }, false, 'blocked'],
    ['contradictory rejection with permanent identity', 'guest-a', linked, true, 'blocked'],
    ['unknown anonymous status', 'guest-a', { ...linked, is_anonymous: undefined }, false, 'blocked'],
    ['anonymous with Google identity', 'guest-a', { ...linked, is_anonymous: true }, false, 'blocked'],
];
for (const [name, expected, user, rejected, outcome] of cases) {
    test(name, () => assert.equal(classifyLink(expected, user, rejected), outcome));
}
