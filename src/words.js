// The words DOSA uses to explain itself. Slowest last.
export const BIGO = [
  { o: '1', say: 'O of one', name: 'constant', time: 'The work stays the same, however big the input gets.', space: 'It keeps the same small amount, however big the input gets.', like: 'Taking the top dosa off a pile.', at: '1 step' },
  { o: 'log n', say: 'O of log n', name: 'logarithmic', time: 'Double the input and it needs only a little more work.', space: 'Double the input and it keeps only a little more.', like: 'Finding a word in a dictionary by halving the pages.', at: '10 steps' },
  { o: 'n', say: 'O of n', name: 'linear', time: 'Double the input and the work doubles.', space: 'Double the input and it keeps twice as much.', like: 'Checking every item once.', at: '1,000 steps' },
  { o: 'n log n', say: 'O of n log n', name: 'linearithmic', time: 'Double the input and the work slightly more than doubles.', space: 'Double the input and it keeps slightly more than twice as much.', like: 'Sorting a list the fast way.', at: '10,000 steps' },
  { o: 'n²', say: 'O of n squared', name: 'quadratic', time: 'Double the input and the work becomes four times bigger.', space: 'Double the input and it keeps four times as much.', like: 'Comparing every item with every other item.', at: '1 million steps' },
  { o: 'n³', say: 'O of n cubed', name: 'cubic', time: 'Double the input and the work becomes eight times bigger.', space: 'Double the input and it keeps eight times as much.', like: 'Checking every group of three items.', at: '1 billion steps' },
  { o: '2ⁿ', say: 'O of two to the n', name: 'exponential', time: 'Every single extra item multiplies the work.', space: 'Every single extra item multiplies what it keeps.', like: 'Trying every possible combination.', at: 'More steps than atoms in the universe' }
]
export const ORDERS = BIGO.map(b => b.o)
export const bigO = o => BIGO.find(b => b.o === o)

export const GLOSSARY = [
  ['Input', 'What you give your code to work on, such as a list, a word or a number.'],
  ['n', 'The size of the input. A list of 5 items has n = 5.'],
  ['Step', 'One line running, or one item that a built-in such as sort has to go through. Steps are not seconds: they are the same on every computer.'],
  ['Time', 'How the number of steps grows as the input gets bigger.'],
  ['Space', 'How much extra your code has to keep in memory at once. The input itself is not counted.'],
  ['O( )', 'Big O. It names the pattern of growth and ignores small details. O(n) means “grows in line with n”.']
]

export const MAKERS = [
  ['ordered(n)', 'a list: 0, 1, 2 and so on'], ['descending(n)', 'a list from n down to 1'], ['shuffled(n)', 'a list in mixed order'],
  ['word(n)', 'text with n letters'], ['words(n)', 'a list of n short words'], ['same(n)', 'text with one letter repeated'], ['brackets(n)', 'text made of ()()'],
  ['square(n)', 'a grid with n rows and n columns'], ['pairs(n)', 'a list of n pairs'], ['graph(n)', 'n connected points'],
  ['linked(n)', 'a linked list'], ['tree(n)', 'a balanced tree']
]

// Common error messages, said plainly. The original message is always shown too.
const ERRORS = [
  [/Cannot (?:read|set) properties of (null|undefined) \((?:reading|setting) '(.+?)'\)/, m => `The code asked for ⟦.${m[2]}⟧ on something that is ${m[1] === 'null' ? 'empty (null)' : 'missing (undefined)'}. Check for that case first.`],
  [/'NoneType' object has no attribute '(.+?)'/, m => `The code asked for ⟦.${m[1]}⟧ on something that is None, which means nothing. Check for that case first.`],
  [/(?:name '(.+?)' is not defined|(\S+) is not defined)/, m => `Nothing called ⟦${m[1] || m[2]}⟧ exists here. Check the spelling, or create it first.`],
  [/(\S+) is not a function/, m => `⟦${m[1]}⟧ is being called like a function, but it isn’t one. Check the spelling.`],
  [/Cannot (?:read|assign) field "(.+?)" because "(.+?)"/, m => `The code asked for ⟦.${m[1]}⟧ on ⟦${m[2]}⟧, but ⟦${m[2]}⟧ is null, which means nothing. Check for that case first.`],
  [/Cannot invoke "(?:[\w.]*\.)?(\w+)\(\)" because (?:the return value of )?"(.+?)" is null/, m => `The code used ⟦${m[2]}⟧, but it is null, which means nothing. Check for that case first.`],
  [/^NullPointerException/, () => 'The code used something that is null, which means nothing. Check for that case first.'],
  [/Index (-?\d+) out of bounds for length (\d+)/, m => m[2] === '0' ? `The code asked for position ${m[1]}, but there is nothing in it.` : `The code asked for position ${m[1]}, but there are only ${m[2]} places, numbered 0 to ${m[2] - 1}.`],
  [/^ConcurrentModification/, () => 'The code added or removed items while looping over the same collection. Change a copy, or do it after the loop.'],
  [/^(EmptyStack|NoSuchElement)/, () => 'The code tried to take an item from something empty. Check that it isn’t empty first.'],
  [/invalid literal for int|could not convert string to float/, () => 'The code tried to turn text into a number, but the text isn’t a number.'],
  [/^NumberFormat/, () => 'The code tried to turn text into a number, but the text isn’t a number.'],
  [/^ClassCast/, () => 'The code treated a value as a type it isn’t.'],
  [/^UnsupportedOperation/, () => 'This collection can’t be changed. ⟦List.of⟧ and ⟦Arrays.asList⟧ make lists of a fixed size. Copy it into a ⟦new ArrayList<>(...)⟧ first.'],
  [/^NegativeArraySize/, () => 'An array can’t have fewer than 0 places.'],
  [/\/ by zero/, () => 'The code tried to divide by zero.'],
  [/^(\w[^']*|'(.+?)') is nullptr|^'(.+?)' is nullptr/, m => `${m[2] ? `⟦${m[2]}⟧` : 'The pointer'} is ⟦nullptr⟧, which means it points to nothing. Check for that case first.`],
  [/position (-?\d+) is outside .*?: it is empty/, m => `The code asked for position ${m[1]}, but there is nothing in it. Real C++ would not stop here: it would read whatever lies in memory.`],
  [/position (-?\d+) is outside/, m => `The code asked for position ${m[1]}, which doesn’t exist. Real C++ would not stop here: it would read whatever lies in memory, and the answer could be anything.`],
  [/is read before it was given a value|never given a value/, () => 'This was used before it was given a value. Real C++ would use whatever was left in memory, so the answer could be anything. Give it a value first.'],
  [/already given back with delete/, () => 'This memory was already freed with ⟦delete⟧, so it can’t be used or freed again. Set the pointer to ⟦nullptr⟧ after deleting it.'],
  [/points at old memory/, () => 'Adding to a vector can move all its items to a new place in memory. Anything that pointed at the old place is no longer safe. Use positions instead, or get the reference again.'],
  [/changed size while the loop/, () => 'The code added or removed items while looping over the same container. Do it after the loop, or change a copy.'],
  [/item that was erased/, () => 'Once an item is erased, its iterator can’t be used. Use the new position that ⟦erase⟧ gives back.'],
  [/iterator is at the end|one past the last item/, () => 'The end is the place just after the last item, so there is nothing there to read. Check against ⟦end()⟧ first.'],
  [/was used on an empty/, () => 'The code tried to take an item from something empty. Check ⟦empty()⟧ first.'],
  [/ended without returning a value/, () => 'The function promised to give something back, but it reached its last line without a ⟦return⟧. Check every path through it.'],
  [/^out_of_range/, () => 'The code asked for a position or a key that isn’t there.'],
  [/^invalid_argument: sto/, () => 'The code tried to turn text into a number, but the text isn’t a number.'],
  [/nothing caught it/, () => 'The code threw this error on purpose, and no ⟦catch⟧ was there to handle it.'],
  [/^division by zero/, () => 'The code tried to divide by zero.'],
  [/index out of range/, () => 'The code asked for a position that doesn’t exist. Positions start at 0, so the last one is the length minus 1.'],
  [/^KeyError/, () => 'The code looked up a key that isn’t there.'],
  [/ZeroDivision/, () => 'The code tried to divide by zero.'],
  [/before initialization|cannot access local variable/, () => 'A variable was used before it was given a value.'],
  [/Assignment to constant/, () => 'A ⟦const⟧ can’t be changed. Use ⟦let⟧ if it needs to change.'],
  [/unsupported operand|can only concatenate|must be str, not/, () => 'Two values of different kinds were mixed, such as text and a number.'],
  [/positional argument/, () => 'A function was called with too many or too few inputs.']
]
export function plain (message = '', typed) {
  if (typed?.missed && /^(EOFError|NoSuchElement|NullPointer|TypeError)|because .* is null/.test(message)) return 'The code asked for more than was typed. Add more in “What the user types”, or read less.'
  if (typed?.asked && /^InputMismatch/.test(message)) return 'The code expected a number, but something else was typed.'
  for (const [test, text] of ERRORS) { const m = test.exec(message); if (m) return text(m) }
  return 'This line could not run. The message above comes straight from the language.'
}
