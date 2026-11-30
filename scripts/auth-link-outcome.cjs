'use strict';

// Diagnostic classification only. The caller must obtain the user from Auth getUser().
function classifyLink(expectedSubject, user, rejected = false) {
    if (!expectedSubject || !user || user.id !== expectedSubject) return 'blocked';
    const hasGoogle = Array.isArray(user.identities) &&
        user.identities.some(identity => identity.provider === 'google');
    if (user.is_anonymous === false && hasGoogle && !rejected) return 'linked';
    if (user.is_anonymous === true && !hasGoogle) return rejected ? 'preserved' : 'pending';
    return 'blocked';
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { classifyLink };
} else {
    globalThis.classifyLink = classifyLink;
}
