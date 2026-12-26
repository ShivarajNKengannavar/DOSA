// `tries` are one-line changes. `then` is what each one really does, and the tests hold us to it.
export const recipes = [
  {
    id: 'duplicate',
    name: 'Find a duplicate',
    code: `function hasDuplicate(nums) {
  const seen = new Set();
  for (const x of nums) {
    if (seen.has(x)) return true;
    seen.add(x);
  }
  return false;
}`,
    call: 'hasDuplicate([3, 8, 5, 1, 8, 2])',
    expect: 'true',
    grow: 'n => hasDuplicate(range(n))',
    order: 'n',
    tries: [
      { label: 'Scan the whole set each time', from: 'seen.has(x)', to: '[...seen].includes(x)', then: 'n²' },
      { label: 'Forget to remember', from: '    seen.add(x);\n', to: '', then: 'wrong' }
    ]
  },
  {
    id: 'binary',
    name: 'Binary search',
    code: `function search(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`,
    call: 'search([2, 5, 8, 12, 16, 23, 38], 38)',
    expect: '6',
    grow: 'n => search(range(n), n)',
    order: 'log n',
    tries: [
      { label: 'Forget the + 1', from: 'lo = mid + 1', to: 'lo = mid', then: 'stuck' },
      { label: 'Stop one early', from: 'lo <= hi', to: 'lo < hi', then: 'wrong' },
      { label: 'Copy the slice', from: 'nums[mid] === target', to: 'nums.slice(lo, hi + 1)[mid - lo] === target', then: 'n' }
    ]
  },
  {
    id: 'bubble',
    name: 'Bubble sort',
    code: `function sort(nums) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < nums.length - 1 - i; j++) {
      if (nums[j] > nums[j + 1]) {
        const temp = nums[j];
        nums[j] = nums[j + 1];
        nums[j + 1] = temp;
      }
    }
  }
  return nums;
}`,
    call: 'sort([5, 2, 9, 1, 6])',
    expect: '[1, 2, 5, 6, 9]',
    grow: 'n => sort(shuffled(n))',
    order: 'n²',
    tries: [
      { label: 'Skip the temp', from: 'nums[j + 1] = temp', to: 'nums[j + 1] = nums[j]', then: 'wrong' },
      { label: 'Flip the comparison', from: 'nums[j] > nums[j + 1]', to: 'nums[j] < nums[j + 1]', then: 'wrong' }
    ]
  },
  {
    id: 'list',
    name: 'Reverse a linked list',
    code: `function build(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) {
    head = { value: values[i], next: head };
  }
  return head;
}

function reverse(head) {
  let prev = null;
  let current = head;
  while (current) {
    const next = current.next;
    current.next = prev;
    prev = current;
    current = next;
  }
  return prev;
}`,
    call: 'reverse(build([1, 2, 3, 4]))',
    expect: '{ value: 4, next: { value: 3, next: { value: 2, next: { value: 1, next: null } } } }',
    grow: 'n => reverse(build(range(n)))',
    order: 'n',
    tries: [
      { label: 'Save next too late', from: '    const next = current.next;\n    current.next = prev;', to: '    current.next = prev;\n    const next = current.next;', then: 'wrong' },
      { label: 'Return the old head', from: 'return prev', to: 'return head', then: 'wrong' }
    ]
  },
  {
    id: 'tree',
    name: 'Tree depth',
    code: `function build(nums, lo = 0, hi = nums.length - 1) {
  if (lo > hi) return null;
  const mid = Math.floor((lo + hi) / 2);
  return {
    value: nums[mid],
    left: build(nums, lo, mid - 1),
    right: build(nums, mid + 1, hi)
  };
}

function depth(node) {
  if (!node) return 0;
  return 1 + Math.max(depth(node.left), depth(node.right));
}

const root = build(range(7));`,
    call: 'depth(root)',
    expect: '3',
    grow: 'n => depth(build(range(n)))',
    order: 'n',
    tries: [
      { label: 'Forget the empty case', from: '  if (!node) return 0;\n', to: '', then: 'error' },
      { label: 'Use min, not max', from: 'Math.max(depth(node.left), depth(node.right))', to: 'Math.min(depth(node.left), 0)', then: 'wrong' }
    ]
  },
  {
    id: 'fib',
    name: 'Fibonacci with memory',
    code: `const memo = new Map();

function fib(n) {
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n);
  const answer = fib(n - 1) + fib(n - 2);
  memo.set(n, answer);
  return answer;
}`,
    call: 'fib(6)',
    expect: '8',
    grow: 'n => fib(n)',
    order: 'n',
    tries: [
      { label: 'Lose the memory', from: '  memo.set(n, answer);\n', to: '', then: '2ⁿ' },
      { label: 'Remove the base case', from: '  if (n < 2) return n;\n', to: '', then: 'stuck' }
    ]
  },
  {
    id: 'grid',
    name: 'Paths across a grid',
    code: `function paths(size) {
  const grid = [];
  for (let r = 0; r < size; r++) {
    grid.push(new Array(size).fill(1));
  }
  for (let r = 1; r < size; r++) {
    for (let c = 1; c < size; c++) {
      grid[r][c] = grid[r - 1][c] + grid[r][c - 1];
    }
  }
  return grid[size - 1][size - 1];
}`,
    call: 'paths(4)',
    expect: '20',
    grow: 'n => paths(n)',
    order: 'n²',
    tries: [
      { label: 'Add the diagonal too', from: 'grid[r][c - 1];', to: 'grid[r][c - 1] + grid[r - 1][c - 1];', then: 'wrong' },
      { label: 'Reuse one row', from: '  const grid = [];\n', to: '  const grid = [], row = new Array(size).fill(1);\n', from2: 'new Array(size).fill(1));\n  }\n  for (let r = 1', to2: 'row);\n  }\n  for (let r = 1', then: 'n²', space: 'n' }
    ]
  },
  {
    id: 'blank',
    name: 'Blank page',
    code: `function solve(nums) {
  return nums.length;
}`,
    call: 'solve([1, 2, 3])',
    expect: '',
    grow: 'n => solve(range(n))',
    order: '1',
    tries: []
  }
]

export function applyTry (code, change) {
  for (const [from, to] of [[change.from, change.to], [change.from2, change.to2]]) {
    if (from === undefined) continue
    if (!code.includes(from)) return null
    code = code.replace(from, () => to)
  }
  return code
}
