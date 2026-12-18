import { Challenge } from '../models/index.js';

const js = (slug, title, difficulty, instructions, functionName, params, cases) => ({
  slug, title, difficulty, kind: 'js', instructions, functionName,
  starter: `function ${functionName}(${params}) {\n  // your code here\n}\n`,
  tests: cases.map(([args, expected]) => ({ name: `${functionName}(${args.map((a) => JSON.stringify(a)).join(', ')})`, args, expected })),
});
const dom = (slug, title, difficulty, instructions, starter, checks) => ({
  slug, title, difficulty, kind: 'dom', instructions, starter,
  tests: checks.map(([name, check]) => ({ name, check })),
});
const byId = (id) => `document.getElementById("${id}")`;

export const builtIn = [
  js('reverse-string', 'Reverse a string', 'easy', 'Return the characters of `text` in reverse order.', 'reverse', 'text', [[['hello'], 'olleh'], [[''], ''], [['ab c'], 'c ba']]),
  js('sum-array', 'Sum of an array', 'easy', 'Return the sum of all numbers. An empty array sums to 0.', 'sum', 'numbers', [[[[1, 2, 3]], 6], [[[]], 0], [[[-5, 5, 10]], 10]]),
  js('fizzbuzz', 'FizzBuzz value', 'easy', 'Return "Fizz" for multiples of 3, "Buzz" for multiples of 5, "FizzBuzz" for both, otherwise the number.', 'fizzBuzz', 'n', [[[3], 'Fizz'], [[10], 'Buzz'], [[30], 'FizzBuzz'], [[7], 7]]),
  js('palindrome', 'Palindrome check', 'medium', 'Return true when `text` reads the same both ways, ignoring case, spaces and punctuation.', 'isPalindrome', 'text', [[['Racecar'], true], [['A man, a plan, a canal: Panama'], true], [['code'], false]]),
  js('word-count', 'Count words', 'medium', 'Return an object mapping each lower-case word to how many times it appears. Words are separated by spaces.', 'countWords', 'sentence', [[['a b a'], { a: 2, b: 1 }], [['Go go GO'], { go: 3 }], [[''], {}]]),
  js('brackets', 'Balanced brackets', 'hard', 'Return true when every (, [ and { in the string is closed in the right order.', 'isBalanced', 'text', [[['([]{})'], true], [['(]'], false], [['((('], false], [[''], true], [['a(b)c'], true]]),
  js('flatten', 'Flatten nested arrays', 'hard', 'Return a flat array from arbitrarily nested arrays, without using `.flat()`.', 'flatten', 'array', [[[[1, [2, [3, [4]]]]], [1, 2, 3, 4]], [[[]], []], [[[[[]], 5]], [5]]]),
  dom('login-form', 'Build a login form', 'easy', 'Create a form with a labelled e-mail field, a labelled password field and a submit button.', '<form>\n\n</form>\n', [
    ['There is a form', '!!document.querySelector("form")'],
    ['E-mail field with a label', '(document.querySelector("input[type=email]")?.labels.length ?? 0) > 0'],
    ['Password field with a label', '(document.querySelector("input[type=password]")?.labels.length ?? 0) > 0'],
    ['A submit button', '!!document.querySelector("form button:not([type=button]), form input[type=submit]")'],
  ]),
  dom('navbar', 'Responsive navbar', 'medium', 'Build a `<nav>` with at least three links laid out with flexbox. Links must have an href.', '<style>\n\n</style>\n<nav>\n\n</nav>\n', [
    ['A nav element', '!!document.querySelector("nav")'],
    ['Three or more links', 'document.querySelectorAll("nav a[href]").length >= 3'],
    ['Uses flexbox', '[...document.querySelectorAll("nav, nav *")].some((e) => getComputedStyle(e).display === "flex")'],
  ]),
  dom('counter', 'Click counter', 'medium', 'Show `0` inside an element with id `count`. A button with id `add` increases it by one per click.', '<p id="count">0</p>\n<button id="add">Add</button>\n<script>\n\n</script>\n', [
    ['Starts at 0', `${byId('count')}.textContent.trim() === "0"`],
    ['Two clicks show 2', `(${byId('add')}.click(), ${byId('add')}.click(), ${byId('count')}.textContent.trim() === "2")`],
  ]),
  dom('calculator', 'Simple calculator', 'hard', 'Two inputs with ids `a` and `b`, a button with id `add`, and an element with id `result` that shows their sum after a click.', '<input id="a" type="number" aria-label="First number">\n<input id="b" type="number" aria-label="Second number">\n<button id="add">Add</button>\n<output id="result"></output>\n<script>\n\n</script>\n', [
    ['2 + 3 shows 5', `(${byId('a')}.value = "2", ${byId('b')}.value = "3", ${byId('add')}.click(), ${byId('result')}.textContent.trim() === "5")`],
    ['1.5 + 1 shows 2.5', `(${byId('a')}.value = "1.5", ${byId('b')}.value = "1", ${byId('add')}.click(), ${byId('result')}.textContent.trim() === "2.5")`],
  ]),
  dom('countdown', 'Countdown timer', 'hard', 'Show `10` in an element with id `time`. Clicking the button with id `start` counts down by one every second.', '<p id="time">10</p>\n<button id="start">Start</button>\n<script>\n\n</script>\n', [
    ['Starts at 10', `${byId('time')}.textContent.trim() === "10"`],
    ['Counts down after Start', `(${byId('start')}.click(), new Promise((done) => setTimeout(done, 2300)).then(() => { const n = Number(${byId('time')}.textContent); return n >= 7 && n <= 9; }))`],
  ]),
];

export async function seedChallenges() {
  // Only inserts what is missing, so administrator edits survive restarts.
  await Challenge.bulkWrite(builtIn.map((c) => ({ updateOne: { filter: { slug: c.slug }, update: { $setOnInsert: c }, upsert: true } })));
}
