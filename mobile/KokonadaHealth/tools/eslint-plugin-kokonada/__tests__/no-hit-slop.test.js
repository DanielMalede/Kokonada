const { RuleTester } = require('eslint');
const rule = require('../lib/rules/no-hit-slop');

// T-06: a control reaches 48dp by being drawn inside a 48dp view, never by hitSlop.
const ruleTester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2021, sourceType: 'module', ecmaFeatures: { jsx: true } },
});

const message = 'hitSlop is not a way to reach 48dp: draw the control inside a 48dp Pressable (Pressable48).';

ruleTester.run('no-hit-slop', rule, {
  valid: [
    { code: 'const a = <Pressable onPress={go} />;' },
    { code: 'const style = { minWidth: 48, minHeight: 48 };' },
    { code: "const s = 'hitSlop in a string';" },
    // a comment is not a prop
    { code: '// hitSlop was removed\nconst a = 1;' },
  ],
  invalid: [
    { code: 'const a = <Pressable hitSlop={8} onPress={go} />;', errors: [{ message }] },
    { code: 'const a = <View hitSlop={{ top: 8, bottom: 8 }} />;', errors: [{ message }] },
    { code: 'const props = { hitSlop: 8 };', errors: [{ message }] },
    { code: "const props = { 'hitSlop': 8 };", errors: [{ message }] },
    { code: 'const hitSlop = 8; const props = { hitSlop };', errors: [{ message }] },
    { code: 'const a = <Pressable {...rest} hitSlop={HIT} />;', errors: [{ message }] },
  ],
});
