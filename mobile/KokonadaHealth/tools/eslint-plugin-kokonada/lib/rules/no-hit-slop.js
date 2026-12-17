'use strict';

// A touch target is 48 by 48dp, measured on the view's own bounds (T-06, R-05). hitSlop makes a small view reachable
// without making it big, which is exactly what the rule is there to stop: draw the control inside a 48dp Pressable.

const MESSAGE = 'hitSlop is not a way to reach 48dp: draw the control inside a 48dp Pressable (Pressable48).';

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Ban hitSlop as a way to reach the 48dp touch target.' },
    schema: [],
    messages: { noHitSlop: MESSAGE },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name && node.name.type === 'JSXIdentifier' && node.name.name === 'hitSlop') {
          context.report({ node, messageId: 'noHitSlop' });
        }
      },
      Property(node) {
        if (node.computed) { return; }
        const key = node.key;
        const name = key.type === 'Identifier' ? key.name : key.type === 'Literal' ? key.value : null;
        if (name === 'hitSlop') { context.report({ node, messageId: 'noHitSlop' }); }
      },
    };
  },
};
