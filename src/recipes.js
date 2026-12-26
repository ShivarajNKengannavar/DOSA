// Every recipe exists in all four languages and shares one call. `tries` are one-line changes, and the tests hold each one to `then`.
const group = (name, items) => items.map(r => ({ ...r, group: name }))

export const recipes = [
  ...group('Searching', [
    {
      id: 'linear', name: 'Linear search', time: 'n', space: '1', call: 'search([7, 3, 9, 4], 9)', expect: '2', grow: 'search(ordered(n), n)',
      js: `function search(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] === target) return i;
  }
  return -1;
}`,
      py: `def search(nums, target):
    for i in range(len(nums)):
        if nums[i] == target:
            return i
    return -1`,
      java: `int search(int[] nums, int target) {
    for (int i = 0; i < nums.length; i++) {
        if (nums[i] == target) return i;
    }
    return -1;
}`,
      cpp: `int search(vector<int>& nums, int target) {
    for (int i = 0; i < nums.size(); i++) {
        if (nums[i] == target) return i;
    }
    return -1;
}`
    },
    {
      id: 'binary', name: 'Binary search', time: 'log n', space: '1', call: 'search([2, 5, 8, 12, 16, 23, 38], 38)', expect: '6', grow: 'search(ordered(n), n)',
      js: `function search(nums, target) {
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
      py: `def search(nums, target):
    lo = 0
    hi = len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`,
      java: `int search(int[] nums, int target) {
    int lo = 0;
    int hi = nums.length - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
      cpp: `int search(vector<int>& nums, int target) {
    int lo = 0;
    int hi = nums.size() - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
      tries: [
        { label: 'Forget the + 1', from: 'lo = mid + 1', to: 'lo = mid', then: 'stuck' },
        { label: 'Stop one early', from: 'lo <= hi', to: 'lo < hi', then: 'wrong' },
        { label: 'Copy the slice', from: 'nums[mid] === target', to: 'nums.slice(lo, hi + 1)[mid - lo] === target', pyFrom: 'nums[mid] == target', pyTo: 'nums[lo:hi + 1][mid - lo] == target', javaFrom: 'nums[mid] == target', javaTo: 'Arrays.copyOfRange(nums, lo, hi + 1)[mid - lo] == target', cppFrom: 'nums[mid] == target', cppTo: 'vector<int>(nums.begin() + lo, nums.begin() + hi + 1)[mid - lo] == target', then: 'n' }
      ]
    },
    {
      id: 'twosum', name: 'Two sum', time: 'n', space: 'n', call: 'twoSum([2, 7, 11, 15], 26)', expect: '[2, 3]', grow: 'twoSum(ordered(n), -1)',
      js: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`,
      py: `def twoSum(nums, target):
    seen = {}
    for i in range(len(nums)):
        need = target - nums[i]
        if need in seen:
            return [seen[need], i]
        seen[nums[i]] = i
    return []`,
      java: `int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
        int need = target - nums[i];
        if (seen.containsKey(need)) return new int[]{seen.get(need), i};
        seen.put(nums[i], i);
    }
    return new int[0];
}`,
      cpp: `vector<int> twoSum(vector<int>& nums, int target) {
    unordered_map<int, int> seen;
    for (int i = 0; i < nums.size(); i++) {
        int need = target - nums[i];
        if (seen.count(need)) return {seen[need], i};
        seen[nums[i]] = i;
    }
    return {};
}`,
      tries: [{ label: 'Search the list instead', from: 'seen.has(need)', to: 'nums.indexOf(need) > i', pyFrom: 'need in seen:', pyTo: 'need in nums[:i]:', cppFrom: 'seen.count(need)', cppTo: 'count(nums.begin(), nums.begin() + i, need)', then: 'n²', js: false }]
    },
    {
      id: 'duplicate', name: 'Find a duplicate', time: 'n', space: 'n', call: 'hasDuplicate([3, 8, 5, 1, 8, 2])', expect: 'true', grow: 'hasDuplicate(ordered(n))',
      js: `function hasDuplicate(nums) {
  const seen = new Set();
  for (const x of nums) {
    if (seen.has(x)) return true;
    seen.add(x);
  }
  return false;
}`,
      py: `def hasDuplicate(nums):
    seen = set()
    for x in nums:
        if x in seen:
            return True
        seen.add(x)
    return False`,
      java: `boolean hasDuplicate(int[] nums) {
    Set<Integer> seen = new HashSet<>();
    for (int x : nums) {
        if (seen.contains(x)) return true;
        seen.add(x);
    }
    return false;
}`,
      cpp: `bool hasDuplicate(vector<int>& nums) {
    unordered_set<int> seen;
    for (int x : nums) {
        if (seen.count(x)) return true;
        seen.insert(x);
    }
    return false;
}`,
      tries: [
        { label: 'Scan the whole set each time', from: 'seen.has(x)', to: '[...seen].includes(x)', pyFrom: 'x in seen', pyTo: 'x in list(seen)', javaFrom: 'seen.contains(x)', javaTo: 'new ArrayList<>(seen).contains(x)', cppFrom: 'seen.count(x)', cppTo: 'count(seen.begin(), seen.end(), x)', then: 'n²' },
        { label: 'Forget to remember', from: '    seen.add(x);\n', to: '', pyFrom: '        seen.add(x)\n', pyTo: '', javaFrom: '        seen.add(x);\n', javaTo: '', cppFrom: '        seen.insert(x);\n', cppTo: '', then: 'wrong' }
      ]
    }
  ]),
  ...group('Sorting', [
    {
      id: 'bubble', name: 'Bubble sort', time: 'n²', space: '1', call: 'sort([5, 2, 9, 1, 6])', expect: '[1, 2, 5, 6, 9]', grow: 'sort(shuffled(n))',
      js: `function sort(nums) {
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
      py: `def sort(nums):
    for i in range(len(nums)):
        for j in range(len(nums) - 1 - i):
            if nums[j] > nums[j + 1]:
                temp = nums[j]
                nums[j] = nums[j + 1]
                nums[j + 1] = temp
    return nums`,
      java: `int[] sort(int[] nums) {
    for (int i = 0; i < nums.length; i++) {
        for (int j = 0; j < nums.length - 1 - i; j++) {
            if (nums[j] > nums[j + 1]) {
                int temp = nums[j];
                nums[j] = nums[j + 1];
                nums[j + 1] = temp;
            }
        }
    }
    return nums;
}`,
      cpp: `vector<int> sort(vector<int> nums) {
    for (int i = 0; i < nums.size(); i++) {
        for (int j = 0; j + 1 < nums.size() - i; j++) {
            if (nums[j] > nums[j + 1]) {
                int temp = nums[j];
                nums[j] = nums[j + 1];
                nums[j + 1] = temp;
            }
        }
    }
    return nums;
}`,
      tries: [
        { label: 'Skip the temp', from: 'nums[j + 1] = temp', to: 'nums[j + 1] = nums[j]', then: 'wrong' },
        { label: 'Flip the comparison', from: 'nums[j] > nums[j + 1]', to: 'nums[j] < nums[j + 1]', then: 'wrong' }
      ]
    },
    {
      id: 'insertion', name: 'Insertion sort', time: 'n²', space: '1', call: 'sort([5, 2, 9, 1, 6])', expect: '[1, 2, 5, 6, 9]', grow: 'sort(descending(n))',
      js: `function sort(nums) {
  for (let i = 1; i < nums.length; i++) {
    const x = nums[i];
    let j = i - 1;
    while (j >= 0 && nums[j] > x) {
      nums[j + 1] = nums[j];
      j--;
    }
    nums[j + 1] = x;
  }
  return nums;
}`,
      py: `def sort(nums):
    for i in range(1, len(nums)):
        x = nums[i]
        j = i - 1
        while j >= 0 and nums[j] > x:
            nums[j + 1] = nums[j]
            j -= 1
        nums[j + 1] = x
    return nums`,
      java: `int[] sort(int[] nums) {
    for (int i = 1; i < nums.length; i++) {
        int x = nums[i];
        int j = i - 1;
        while (j >= 0 && nums[j] > x) {
            nums[j + 1] = nums[j];
            j--;
        }
        nums[j + 1] = x;
    }
    return nums;
}`,
      cpp: `vector<int> sort(vector<int> nums) {
    for (int i = 1; i < nums.size(); i++) {
        int x = nums[i];
        int j = i - 1;
        while (j >= 0 && nums[j] > x) {
            nums[j + 1] = nums[j];
            j--;
        }
        nums[j + 1] = x;
    }
    return nums;
}`,
      tries: [{ label: 'Forget to step back', from: '      j--;\n', to: '', pyFrom: '            j -= 1\n', pyTo: '', javaFrom: '            j--;\n', javaTo: '', cppFrom: '            j--;\n', cppTo: '', then: 'stuck' }]
    },
    {
      id: 'merge', name: 'Merge sort', time: 'n log n', space: 'n', call: 'sort([5, 2, 9, 1, 6, 3])', expect: '[1, 2, 3, 5, 6, 9]', grow: 'sort(shuffled(n))',
      js: `function sort(nums) {
  if (nums.length <= 1) return nums;
  const mid = Math.floor(nums.length / 2);
  const left = sort(nums.slice(0, mid));
  const right = sort(nums.slice(mid));
  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) out.push(left[i++]);
    else out.push(right[j++]);
  }
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);
  return out;
}`,
      py: `def sort(nums):
    if len(nums) <= 1:
        return nums
    mid = len(nums) // 2
    left = sort(nums[:mid])
    right = sort(nums[mid:])
    out = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            out.append(left[i])
            i += 1
        else:
            out.append(right[j])
            j += 1
    while i < len(left):
        out.append(left[i])
        i += 1
    while j < len(right):
        out.append(right[j])
        j += 1
    return out`,
      java: `int[] sort(int[] nums) {
    if (nums.length <= 1) return nums;
    int mid = nums.length / 2;
    int[] left = sort(Arrays.copyOfRange(nums, 0, mid));
    int[] right = sort(Arrays.copyOfRange(nums, mid, nums.length));
    int[] out = new int[nums.length];
    int i = 0;
    int j = 0;
    int k = 0;
    while (i < left.length && j < right.length) {
        if (left[i] <= right[j]) out[k++] = left[i++];
        else out[k++] = right[j++];
    }
    while (i < left.length) out[k++] = left[i++];
    while (j < right.length) out[k++] = right[j++];
    return out;
}`,
      cpp: `vector<int> sort(vector<int> nums) {
    if (nums.size() <= 1) return nums;
    int mid = nums.size() / 2;
    vector<int> left = sort(vector<int>(nums.begin(), nums.begin() + mid));
    vector<int> right = sort(vector<int>(nums.begin() + mid, nums.end()));
    vector<int> out;
    int i = 0;
    int j = 0;
    while (i < left.size() && j < right.size()) {
        if (left[i] <= right[j]) out.push_back(left[i++]);
        else out.push_back(right[j++]);
    }
    while (i < left.size()) out.push_back(left[i++]);
    while (j < right.size()) out.push_back(right[j++]);
    return out;
}`,
      tries: [{ label: 'Drop the right leftovers', from: '  while (j < right.length) out.push(right[j++]);\n', to: '', pyFrom: '    while j < len(right):\n        out.append(right[j])\n        j += 1\n', pyTo: '', javaFrom: '    while (j < right.length) out[k++] = right[j++];\n', javaTo: '', cppFrom: '    while (j < right.size()) out.push_back(right[j++]);\n', cppTo: '', then: 'wrong' }]
    },
    {
      id: 'quick', name: 'Quick sort', time: 'n log n', space: 'log n', call: 'sort([5, 2, 9, 1, 6, 3])', expect: '[1, 2, 3, 5, 6, 9]', grow: 'sort(shuffled(n))',
      js: `function sort(nums, lo = 0, hi = nums.length - 1) {
  if (lo >= hi) return nums;
  const pivot = nums[hi];
  let i = lo;
  for (let j = lo; j < hi; j++) {
    if (nums[j] < pivot) {
      [nums[i], nums[j]] = [nums[j], nums[i]];
      i++;
    }
  }
  [nums[i], nums[hi]] = [nums[hi], nums[i]];
  sort(nums, lo, i - 1);
  sort(nums, i + 1, hi);
  return nums;
}`,
      py: `def sort(nums, lo=0, hi=None):
    if hi is None:
        hi = len(nums) - 1
    if lo >= hi:
        return nums
    pivot = nums[hi]
    i = lo
    for j in range(lo, hi):
        if nums[j] < pivot:
            nums[i], nums[j] = nums[j], nums[i]
            i += 1
    nums[i], nums[hi] = nums[hi], nums[i]
    sort(nums, lo, i - 1)
    sort(nums, i + 1, hi)
    return nums`,
      java: `int[] sort(int[] nums) {
    sort(nums, 0, nums.length - 1);
    return nums;
}

void sort(int[] nums, int lo, int hi) {
    if (lo >= hi) return;
    int pivot = nums[hi];
    int i = lo;
    for (int j = lo; j < hi; j++) {
        if (nums[j] < pivot) {
            swap(nums, i, j);
            i++;
        }
    }
    swap(nums, i, hi);
    sort(nums, lo, i - 1);
    sort(nums, i + 1, hi);
}

void swap(int[] nums, int a, int b) {
    int temp = nums[a];
    nums[a] = nums[b];
    nums[b] = temp;
}`,
      cpp: `void sortPart(vector<int>& nums, int lo, int hi) {
    if (lo >= hi) return;
    int pivot = nums[hi];
    int i = lo;
    for (int j = lo; j < hi; j++) {
        if (nums[j] < pivot) {
            swap(nums[i], nums[j]);
            i++;
        }
    }
    swap(nums[i], nums[hi]);
    sortPart(nums, lo, i - 1);
    sortPart(nums, i + 1, hi);
}

vector<int> sort(vector<int> nums) {
    sortPart(nums, 0, nums.size() - 1);
    return nums;
}`,
      tries: [{ label: 'Forget to place the pivot', from: '  [nums[i], nums[hi]] = [nums[hi], nums[i]];\n', to: '', pyFrom: '    nums[i], nums[hi] = nums[hi], nums[i]\n', pyTo: '', javaFrom: '    swap(nums, i, hi);\n', javaTo: '', cppFrom: '    swap(nums[i], nums[hi]);\n', cppTo: '', then: 'wrong' }]
    }
  ]),
  ...group('Text', [
    {
      id: 'palindrome', name: 'Palindrome check', time: 'n', space: '1', call: 'check("racecar")', expect: 'true', grow: 'check(same(n))',
      js: `function check(text) {
  let left = 0;
  let right = text.length - 1;
  while (left < right) {
    if (text[left] !== text[right]) return false;
    left++;
    right--;
  }
  return true;
}`,
      py: `def check(text):
    left = 0
    right = len(text) - 1
    while left < right:
        if text[left] != text[right]:
            return False
        left += 1
        right -= 1
    return True`,
      java: `boolean check(String text) {
    int left = 0;
    int right = text.length() - 1;
    while (left < right) {
        if (text.charAt(left) != text.charAt(right)) return false;
        left++;
        right--;
    }
    return true;
}`,
      cpp: `bool check(string text) {
    int left = 0;
    int right = text.size() - 1;
    while (left < right) {
        if (text[left] != text[right]) return false;
        left++;
        right--;
    }
    return true;
}`,
      tries: [{ label: 'Start one too far', from: 'text.length - 1', to: 'text.length', pyFrom: 'len(text) - 1', pyTo: 'len(text) - 2', javaFrom: 'text.length() - 1', javaTo: 'text.length()', cppFrom: 'text.size() - 1', cppTo: 'text.size()', javaThen: 'error', then: 'wrong' }]
    },
    {
      id: 'anagram', name: 'Anagram check', time: 'n', space: '1', call: 'anagram("listen", "silent")', expect: 'true', grow: 'anagram(word(n), word(n))',
      js: `function anagram(a, b) {
  if (a.length !== b.length) return false;
  const count = {};
  for (const c of a) count[c] = (count[c] || 0) + 1;
  for (const c of b) {
    if (!count[c]) return false;
    count[c]--;
  }
  return true;
}`,
      py: `def anagram(a, b):
    if len(a) != len(b):
        return False
    count = {}
    for c in a:
        count[c] = count.get(c, 0) + 1
    for c in b:
        if not count.get(c):
            return False
        count[c] -= 1
    return True`,
      java: `boolean anagram(String a, String b) {
    if (a.length() != b.length()) return false;
    int[] count = new int[26];
    for (int i = 0; i < a.length(); i++) count[a.charAt(i) - 'a']++;
    for (int i = 0; i < b.length(); i++) {
        int letter = b.charAt(i) - 'a';
        if (count[letter] == 0) return false;
        count[letter]--;
    }
    return true;
}`,
      cpp: `bool anagram(string a, string b) {
    if (a.size() != b.size()) return false;
    vector<int> count(26);
    for (char c : a) count[c - 'a']++;
    for (char c : b) {
        if (count[c - 'a'] == 0) return false;
        count[c - 'a']--;
    }
    return true;
}`
    },
    {
      id: 'window', name: 'Longest unique stretch', time: 'n', space: '1', call: 'longest("abcabcbb")', expect: '3', grow: 'longest(word(n))',
      js: `function longest(text) {
  const last = {};
  let start = 0;
  let best = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (last[c] >= start) start = last[c] + 1;
    last[c] = i;
    best = Math.max(best, i - start + 1);
  }
  return best;
}`,
      py: `def longest(text):
    last = {}
    start = 0
    best = 0
    for i in range(len(text)):
        c = text[i]
        if last.get(c, -1) >= start:
            start = last[c] + 1
        last[c] = i
        best = max(best, i - start + 1)
    return best`,
      java: `int longest(String text) {
    Map<Character, Integer> last = new HashMap<>();
    int start = 0;
    int best = 0;
    for (int i = 0; i < text.length(); i++) {
        char c = text.charAt(i);
        if (last.getOrDefault(c, -1) >= start) start = last.get(c) + 1;
        last.put(c, i);
        best = Math.max(best, i - start + 1);
    }
    return best;
}`,
      cpp: `int longest(string text) {
    unordered_map<char, int> last;
    int start = 0;
    int best = 0;
    for (int i = 0; i < text.size(); i++) {
        char c = text[i];
        if (last.count(c) && last[c] >= start) start = last[c] + 1;
        last[c] = i;
        best = max(best, i - start + 1);
    }
    return best;
}`,
      tries: [{ label: 'Forget the + 1', from: 'start = last[c] + 1', to: 'start = last[c]', javaFrom: 'start = last.get(c) + 1', javaTo: 'start = last.get(c)', cppFrom: 'start = last[c] + 1', cppTo: 'start = last[c]', then: 'wrong' }]
    },
    {
      id: 'brackets', name: 'Balanced brackets', time: 'n', space: '1', call: 'balanced("([]{})")', expect: 'true', grow: 'balanced(brackets(n))',
      js: `function balanced(text) {
  const pairs = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  for (const c of text) {
    if (!pairs[c]) stack.push(c);
    else if (stack.pop() !== pairs[c]) return false;
  }
  return stack.length === 0;
}`,
      py: `def balanced(text):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for c in text:
        if c not in pairs:
            stack.append(c)
        elif not stack or stack.pop() != pairs[c]:
            return False
    return len(stack) == 0`,
      java: `boolean balanced(String text) {
    Map<Character, Character> pairs = Map.of(')', '(', ']', '[', '}', '{');
    Deque<Character> stack = new ArrayDeque<>();
    for (int i = 0; i < text.length(); i++) {
        char c = text.charAt(i);
        if (!pairs.containsKey(c)) stack.push(c);
        else if (stack.isEmpty() || stack.pop() != pairs.get(c)) return false;
    }
    return stack.isEmpty();
}`,
      cpp: `bool balanced(string text) {
    unordered_map<char, char> pairs = {{')', '('}, {']', '['}, {'}', '{'}};
    stack<char> open;
    for (char c : text) {
        if (!pairs.count(c)) {
            open.push(c);
        } else {
            if (open.empty() || open.top() != pairs[c]) return false;
            open.pop();
        }
    }
    return open.empty();
}`
    }
  ]),
  ...group('Linked lists', [
    {
      id: 'list', name: 'Reverse a linked list', time: 'n', space: '1', call: 'reverse(linked([1, 2, 3, 4]))', expect: 'linked([4, 3, 2, 1])', grow: 'reverse(linked(n))',
      js: `function reverse(head) {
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
      py: `def reverse(head):
    prev = None
    current = head
    while current:
        after = current.next
        current.next = prev
        prev = current
        current = after
    return prev`,
      java: `ListNode reverse(ListNode head) {
    ListNode prev = null;
    ListNode current = head;
    while (current != null) {
        ListNode next = current.next;
        current.next = prev;
        prev = current;
        current = next;
    }
    return prev;
}`,
      cpp: `ListNode* reverse(ListNode* head) {
    ListNode* prev = nullptr;
    ListNode* current = head;
    while (current != nullptr) {
        ListNode* next = current->next;
        current->next = prev;
        prev = current;
        current = next;
    }
    return prev;
}`,
      tries: [
        { label: 'Save next too late', from: '    const next = current.next;\n    current.next = prev;', to: '    current.next = prev;\n    const next = current.next;', pyFrom: '        after = current.next\n        current.next = prev', pyTo: '        current.next = prev\n        after = current.next', javaFrom: '        ListNode next = current.next;\n        current.next = prev;', javaTo: '        current.next = prev;\n        ListNode next = current.next;', cppFrom: '        ListNode* next = current->next;\n        current->next = prev;', cppTo: '        current->next = prev;\n        ListNode* next = current->next;', then: 'wrong' },
        { label: 'Return the old head', from: 'return prev', to: 'return head', then: 'wrong' }
      ]
    },
    {
      id: 'middle', name: 'Find the middle', time: 'n', space: '1', call: 'middle(linked([1, 2, 3, 4, 5]))', expect: '3', grow: 'middle(linked(n))',
      js: `function middle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow.val;
}`,
      py: `def middle(head):
    slow = head
    fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
    return slow.val`,
      java: `int middle(ListNode head) {
    ListNode slow = head;
    ListNode fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
    }
    return slow.val;
}`,
      cpp: `int middle(ListNode* head) {
    ListNode* slow = head;
    ListNode* fast = head;
    while (fast != nullptr && fast->next != nullptr) {
        slow = slow->next;
        fast = fast->next->next;
    }
    return slow->val;
}`,
      tries: [{ label: 'Skip the null check', from: 'fast && fast.next', to: 'fast', pyFrom: 'fast and fast.next', pyTo: 'fast', javaFrom: 'fast != null && fast.next != null', javaTo: 'fast != null', cppFrom: 'fast != nullptr && fast->next != nullptr', cppTo: 'fast != nullptr', then: 'error' }]
    }
  ]),
  ...group('Trees', [
    {
      id: 'tree', name: 'Tree depth', time: 'n', space: 'log n', call: 'depth(tree(7))', expect: '3', grow: 'depth(tree(n))',
      js: `function depth(node) {
  if (!node) return 0;
  return 1 + Math.max(depth(node.left), depth(node.right));
}`,
      py: `def depth(node):
    if not node:
        return 0
    return 1 + max(depth(node.left), depth(node.right))`,
      java: `int depth(TreeNode node) {
    if (node == null) return 0;
    return 1 + Math.max(depth(node.left), depth(node.right));
}`,
      cpp: `int depth(TreeNode* node) {
    if (node == nullptr) return 0;
    return 1 + max(depth(node->left), depth(node->right));
}`,
      tries: [
        { label: 'Forget the empty case', from: '  if (!node) return 0;\n', to: '', pyFrom: '    if not node:\n        return 0\n', pyTo: '', javaFrom: '    if (node == null) return 0;\n', javaTo: '', cppFrom: '    if (node == nullptr) return 0;\n', cppTo: '', then: 'error' },
        { label: 'Forget to count this level', from: '1 + ', to: '', then: 'wrong' }
      ]
    },
    {
      id: 'inorder', name: 'In-order walk', time: 'n', space: 'n', call: 'walk(tree(5))', expect: '[1, 2, 3, 4, 5]', grow: 'walk(tree(n))',
      js: `function walk(node, out = []) {
  if (!node) return out;
  walk(node.left, out);
  out.push(node.val);
  walk(node.right, out);
  return out;
}`,
      py: `def walk(node, out=None):
    if out is None:
        out = []
    if not node:
        return out
    walk(node.left, out)
    out.append(node.val)
    walk(node.right, out)
    return out`,
      java: `List<Integer> walk(TreeNode node) {
    List<Integer> out = new ArrayList<>();
    walk(node, out);
    return out;
}

void walk(TreeNode node, List<Integer> out) {
    if (node == null) return;
    walk(node.left, out);
    out.add(node.val);
    walk(node.right, out);
}`,
      cpp: `void visit(TreeNode* node, vector<int>& out) {
    if (node == nullptr) return;
    visit(node->left, out);
    out.push_back(node->val);
    visit(node->right, out);
}

vector<int> walk(TreeNode* node) {
    vector<int> out;
    visit(node, out);
    return out;
}`,
      tries: [{ label: 'Visit the node first', from: '  walk(node.left, out);\n  out.push(node.val);', to: '  out.push(node.val);\n  walk(node.left, out);', pyFrom: '    walk(node.left, out)\n    out.append(node.val)', pyTo: '    out.append(node.val)\n    walk(node.left, out)', javaFrom: '    walk(node.left, out);\n    out.add(node.val);', javaTo: '    out.add(node.val);\n    walk(node.left, out);', cppFrom: '    visit(node->left, out);\n    out.push_back(node->val);', cppTo: '    out.push_back(node->val);\n    visit(node->left, out);', then: 'wrong' }]
    },
    {
      id: 'levels', name: 'Level by level', time: 'n', space: 'n', call: 'levels(tree(7))', expect: '[[4], [2, 6], [1, 3, 5, 7]]', grow: 'levels(tree(n))',
      js: `function levels(root) {
  const out = [];
  let level = root ? [root] : [];
  while (level.length) {
    out.push(level.map(node => node.val));
    const next = [];
    for (const node of level) {
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    level = next;
  }
  return out;
}`,
      py: `def levels(root):
    out = []
    level = [root] if root else []
    while level:
        out.append([node.val for node in level])
        below = []
        for node in level:
            if node.left:
                below.append(node.left)
            if node.right:
                below.append(node.right)
        level = below
    return out`,
      java: `List<List<Integer>> levels(TreeNode root) {
    List<List<Integer>> out = new ArrayList<>();
    Queue<TreeNode> queue = new LinkedList<>();
    if (root != null) queue.add(root);
    while (!queue.isEmpty()) {
        List<Integer> level = new ArrayList<>();
        int size = queue.size();
        for (int i = 0; i < size; i++) {
            TreeNode node = queue.poll();
            level.add(node.val);
            if (node.left != null) queue.add(node.left);
            if (node.right != null) queue.add(node.right);
        }
        out.add(level);
    }
    return out;
}`,
      cpp: `vector<vector<int>> levels(TreeNode* root) {
    vector<vector<int>> out;
    queue<TreeNode*> waiting;
    if (root != nullptr) waiting.push(root);
    while (!waiting.empty()) {
        vector<int> level;
        int size = waiting.size();
        for (int i = 0; i < size; i++) {
            TreeNode* node = waiting.front();
            waiting.pop();
            level.push_back(node->val);
            if (node->left != nullptr) waiting.push(node->left);
            if (node->right != nullptr) waiting.push(node->right);
        }
        out.push_back(level);
    }
    return out;
}`
    }
  ]),
  ...group('Graphs and grids', [
    {
      id: 'bfs', name: 'Breadth-first search', time: 'n', space: 'n', call: 'visit([[1, 2], [3], [3], []], 0)', expect: '[0, 1, 2, 3]', grow: 'visit(graph(n), 0)',
      js: `function visit(graph, start) {
  const seen = new Set([start]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const next of graph[queue[i]]) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return queue;
}`,
      py: `def visit(graph, start):
    seen = {start}
    queue = [start]
    for node in queue:
        for after in graph[node]:
            if after in seen:
                continue
            seen.add(after)
            queue.append(after)
    return queue`,
      java: `List<Integer> visit(List<List<Integer>> graph, int start) {
    Set<Integer> seen = new HashSet<>();
    List<Integer> queue = new ArrayList<>();
    seen.add(start);
    queue.add(start);
    for (int i = 0; i < queue.size(); i++) {
        for (int next : graph.get(queue.get(i))) {
            if (seen.contains(next)) continue;
            seen.add(next);
            queue.add(next);
        }
    }
    return queue;
}`,
      cpp: `vector<int> visit(vector<vector<int>>& graph, int start) {
    unordered_set<int> seen = {start};
    vector<int> line = {start};
    for (int i = 0; i < line.size(); i++) {
        for (int next : graph[line[i]]) {
            if (seen.count(next)) continue;
            seen.insert(next);
            line.push_back(next);
        }
    }
    return line;
}`,
      tries: [{ label: 'Forget who was visited', from: '      seen.add(next);\n', to: '', pyFrom: '            seen.add(after)\n', pyTo: '', javaFrom: '            seen.add(next);\n', javaTo: '', cppFrom: '            seen.insert(next);\n', cppTo: '', then: 'wrong' }]
    },
    {
      id: 'islands', name: 'Count islands', time: 'n²', space: 'n²', call: 'islands([[1, 1, 0], [0, 0, 0], [1, 0, 1]])', expect: '3', grow: 'islands(square(n))',
      js: `function islands(grid) {
  let count = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (grid[r][c] !== 1) continue;
      count++;
      const stack = [[r, c]];
      while (stack.length) {
        const [y, x] = stack.pop();
        if (!grid[y] || grid[y][x] !== 1) continue;
        grid[y][x] = 0;
        stack.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
      }
    }
  }
  return count;
}`,
      py: `def islands(grid):
    count = 0
    for r in range(len(grid)):
        for c in range(len(grid[0])):
            if grid[r][c] != 1:
                continue
            count += 1
            stack = [(r, c)]
            while stack:
                y, x = stack.pop()
                if not (0 <= y < len(grid) and 0 <= x < len(grid[0])):
                    continue
                if grid[y][x] != 1:
                    continue
                grid[y][x] = 0
                stack.extend([(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)])
    return count`,
      java: `int islands(int[][] grid) {
    int count = 0;
    for (int r = 0; r < grid.length; r++) {
        for (int c = 0; c < grid[0].length; c++) {
            if (grid[r][c] != 1) continue;
            count++;
            Deque<int[]> stack = new ArrayDeque<>();
            stack.push(new int[]{r, c});
            while (!stack.isEmpty()) {
                int[] spot = stack.pop();
                int y = spot[0];
                int x = spot[1];
                if (y < 0 || x < 0 || y >= grid.length || x >= grid[0].length) continue;
                if (grid[y][x] != 1) continue;
                grid[y][x] = 0;
                stack.push(new int[]{y + 1, x});
                stack.push(new int[]{y - 1, x});
                stack.push(new int[]{y, x + 1});
                stack.push(new int[]{y, x - 1});
            }
        }
    }
    return count;
}`,
      cpp: `int islands(vector<vector<int>> grid) {
    int count = 0;
    int rows = grid.size();
    int cols = grid[0].size();
    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            if (grid[r][c] != 1) continue;
            count++;
            stack<pair<int, int>> todo;
            todo.push({r, c});
            while (!todo.empty()) {
                auto [y, x] = todo.top();
                todo.pop();
                if (y < 0 || x < 0 || y >= rows || x >= cols) continue;
                if (grid[y][x] != 1) continue;
                grid[y][x] = 0;
                todo.push({y + 1, x});
                todo.push({y - 1, x});
                todo.push({y, x + 1});
                todo.push({y, x - 1});
            }
        }
    }
    return count;
}`,
      tries: [{ label: 'Forget to sink the land', from: '        grid[y][x] = 0;\n', to: '', pyFrom: '                grid[y][x] = 0\n', pyTo: '', javaFrom: '                grid[y][x] = 0;\n', javaTo: '', cppFrom: '                grid[y][x] = 0;\n', cppTo: '', then: 'stuck' }]
    },
    {
      id: 'grid', name: 'Paths across a grid', time: 'n²', space: 'n²', call: 'paths(4)', expect: '20', grow: 'paths(n)',
      js: `function paths(size) {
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
      py: `def paths(size):
    grid = [[1] * size for _ in range(size)]
    for r in range(1, size):
        for c in range(1, size):
            grid[r][c] = grid[r - 1][c] + grid[r][c - 1]
    return grid[size - 1][size - 1]`,
      java: `int paths(int size) {
    int[][] grid = new int[size][size];
    for (int i = 0; i < size; i++) {
        grid[i][0] = 1;
        grid[0][i] = 1;
    }
    for (int r = 1; r < size; r++) {
        for (int c = 1; c < size; c++) {
            grid[r][c] = grid[r - 1][c] + grid[r][c - 1];
        }
    }
    return grid[size - 1][size - 1];
}`,
      cpp: `int paths(int size) {
    vector<vector<int>> grid(size, vector<int>(size, 1));
    for (int r = 1; r < size; r++) {
        for (int c = 1; c < size; c++) {
            grid[r][c] = grid[r - 1][c] + grid[r][c - 1];
        }
    }
    return grid[size - 1][size - 1];
}`,
      tries: [
        { label: 'Reuse one row', from: 'grid.push(new Array(size).fill(1));', to: 'grid.push(grid[0] || new Array(size).fill(1));', pyFrom: '[[1] * size for _ in range(size)]', pyTo: '[[1] * size] * size', javaFrom: 'new int[size][size];', javaTo: 'new int[size][];\n    Arrays.fill(grid, new int[size]);', then: 'n²', space: 'n' },
        { label: 'Add the diagonal too', from: 'grid[r][c - 1];', to: 'grid[r][c - 1] + grid[r - 1][c - 1];', pyFrom: '+ grid[r][c - 1]', pyTo: '+ grid[r][c - 1] + grid[r - 1][c - 1]', then: 'wrong' }
      ]
    }
  ]),
  ...group('Dynamic programming', [
    {
      id: 'fib', name: 'Fibonacci with memory', time: 'n', space: 'n', call: 'fib(6)', expect: '8', grow: 'fib(n)',
      js: `const memo = new Map();

function fib(n) {
  if (n < 2) return n;
  if (memo.has(n)) return memo.get(n);
  const answer = fib(n - 1) + fib(n - 2);
  memo.set(n, answer);
  return answer;
}`,
      py: `memo = {}

def fib(n):
    if n < 2:
        return n
    if n in memo:
        return memo[n]
    answer = fib(n - 1) + fib(n - 2)
    memo[n] = answer
    return answer`,
      java: `Map<Integer, Long> memo = new HashMap<>();

long fib(int n) {
    if (n < 2) return n;
    if (memo.containsKey(n)) return memo.get(n);
    long answer = fib(n - 1) + fib(n - 2);
    memo.put(n, answer);
    return answer;
}`,
      cpp: `unordered_map<int, long long> memo;

long long fib(int n) {
    if (n < 2) return n;
    if (memo.count(n)) return memo[n];
    long long answer = fib(n - 1) + fib(n - 2);
    memo[n] = answer;
    return answer;
}`,
      tries: [
        { label: 'Lose the memory', from: '  memo.set(n, answer);\n', to: '', pyFrom: '    memo[n] = answer\n', pyTo: '', javaFrom: '    memo.put(n, answer);\n', javaTo: '', cppFrom: '    memo[n] = answer;\n', cppTo: '', then: '2ⁿ' },
        { label: 'Remove the base case', from: '  if (n < 2) return n;\n', to: '', pyFrom: '    if n < 2:\n        return n\n', pyTo: '', javaFrom: '    if (n < 2) return n;\n', javaTo: '', cppFrom: '    if (n < 2) return n;\n', cppTo: '', then: 'stuck' }
      ]
    },
    {
      id: 'kadane', name: 'Best run of numbers', time: 'n', space: '1', call: 'best([-2, 1, -3, 4, -1, 2, 1, -5, 4])', expect: '6', grow: 'best(shuffled(n))',
      js: `function best(nums) {
  let current = nums[0];
  let top = nums[0];
  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]);
    top = Math.max(top, current);
  }
  return top;
}`,
      py: `def best(nums):
    current = nums[0]
    top = nums[0]
    for i in range(1, len(nums)):
        current = max(nums[i], current + nums[i])
        top = max(top, current)
    return top`,
      java: `int best(int[] nums) {
    int current = nums[0];
    int top = nums[0];
    for (int i = 1; i < nums.length; i++) {
        current = Math.max(nums[i], current + nums[i]);
        top = Math.max(top, current);
    }
    return top;
}`,
      cpp: `int best(vector<int>& nums) {
    int current = nums[0];
    int top = nums[0];
    for (int i = 1; i < nums.size(); i++) {
        current = max(nums[i], current + nums[i]);
        top = max(top, current);
    }
    return top;
}`,
      tries: [{ label: 'Never start fresh', from: 'Math.max(nums[i], current + nums[i])', to: 'current + nums[i]', pyFrom: 'max(nums[i], current + nums[i])', pyTo: 'current + nums[i]', cppFrom: 'max(nums[i], current + nums[i])', cppTo: 'current + nums[i]', then: 'wrong' }]
    },
    {
      id: 'coins', name: 'Fewest coins', time: 'n', space: 'n', call: 'fewest([1, 5, 7], 10)', expect: '2', grow: 'fewest([1, 5, 7], n)',
      js: `function fewest(coins, amount) {
  const need = [0];
  for (let a = 1; a <= amount; a++) {
    need[a] = Infinity;
    for (const coin of coins) {
      if (coin <= a) need[a] = Math.min(need[a], need[a - coin] + 1);
    }
  }
  return need[amount];
}`,
      py: `def fewest(coins, amount):
    need = [0]
    for a in range(1, amount + 1):
        need.append(math.inf)
        for coin in coins:
            if coin <= a:
                need[a] = min(need[a], need[a - coin] + 1)
    return need[amount]`,
      java: `int fewest(int[] coins, int amount) {
    int[] need = new int[amount + 1];
    for (int a = 1; a <= amount; a++) {
        need[a] = amount + 1;
        for (int coin : coins) {
            if (coin <= a) need[a] = Math.min(need[a], need[a - coin] + 1);
        }
    }
    return need[amount];
}`,
      cpp: `int fewest(vector<int>& coins, int amount) {
    vector<int> need(amount + 1);
    for (int a = 1; a <= amount; a++) {
        need[a] = amount + 1;
        for (int coin : coins) {
            if (coin <= a) need[a] = min(need[a], need[a - coin] + 1);
        }
    }
    return need[amount];
}`,
      tries: [{ label: 'Forget to count the coin', from: 'need[a - coin] + 1', to: 'need[a - coin]', then: 'wrong' }]
    },
    {
      id: 'lcs', name: 'Longest common subsequence', time: 'n²', space: 'n²', call: 'common("stone", "longest")', expect: '3', grow: 'common(word(n), word(n))',
      js: `function common(a, b) {
  const table = [new Array(b.length + 1).fill(0)];
  for (let i = 1; i <= a.length; i++) {
    table.push([0]);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) table[i][j] = table[i - 1][j - 1] + 1;
      else table[i][j] = Math.max(table[i - 1][j], table[i][j - 1]);
    }
  }
  return table[a.length][b.length];
}`,
      py: `def common(a, b):
    table = [[0] * (len(b) + 1)]
    for i in range(1, len(a) + 1):
        table.append([0])
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                table[i].append(table[i - 1][j - 1] + 1)
            else:
                table[i].append(max(table[i - 1][j], table[i][j - 1]))
    return table[len(a)][len(b)]`,
      java: `int common(String a, String b) {
    int[][] table = new int[a.length() + 1][b.length() + 1];
    for (int i = 1; i <= a.length(); i++) {
        for (int j = 1; j <= b.length(); j++) {
            if (a.charAt(i - 1) == b.charAt(j - 1)) table[i][j] = table[i - 1][j - 1] + 1;
            else table[i][j] = Math.max(table[i - 1][j], table[i][j - 1]);
        }
    }
    return table[a.length()][b.length()];
}`,
      cpp: `int common(string a, string b) {
    vector<vector<int>> table(a.size() + 1, vector<int>(b.size() + 1));
    for (int i = 1; i <= a.size(); i++) {
        for (int j = 1; j <= b.size(); j++) {
            if (a[i - 1] == b[j - 1]) table[i][j] = table[i - 1][j - 1] + 1;
            else table[i][j] = max(table[i - 1][j], table[i][j - 1]);
        }
    }
    return table[a.size()][b.size()];
}`
    }
  ]),
  ...group('Recursion and maths', [
    {
      id: 'hanoi', name: 'Towers of Hanoi', time: '2ⁿ', space: 'n', call: 'moves(3)', expect: '7', grow: 'moves(n)',
      js: `function moves(disks) {
  if (disks === 0) return 0;
  const above = moves(disks - 1);
  const below = moves(disks - 1);
  return above + 1 + below;
}`,
      py: `def moves(disks):
    if disks == 0:
        return 0
    above = moves(disks - 1)
    below = moves(disks - 1)
    return above + 1 + below`,
      java: `int moves(int disks) {
    if (disks == 0) return 0;
    int above = moves(disks - 1);
    int below = moves(disks - 1);
    return above + 1 + below;
}`,
      cpp: `int moves(int disks) {
    if (disks == 0) return 0;
    int above = moves(disks - 1);
    int below = moves(disks - 1);
    return above + 1 + below;
}`,
      tries: [{ label: 'Reuse the first answer', from: 'const below = moves(disks - 1)', to: 'const below = above', pyFrom: 'below = moves(disks - 1)', pyTo: 'below = above', javaFrom: 'int below = moves(disks - 1)', javaTo: 'int below = above', cppFrom: 'int below = moves(disks - 1)', cppTo: 'int below = above', then: 'n' }]
    },
    {
      id: 'subsets', name: 'All subsets', time: '2ⁿ', space: '2ⁿ', call: 'subsets([1, 2])', expect: '[[], [1], [2], [1, 2]]', grow: 'subsets(ordered(n))',
      js: `function subsets(nums) {
  const out = [[]];
  for (const x of nums) {
    const size = out.length;
    for (let i = 0; i < size; i++) out.push([...out[i], x]);
  }
  return out;
}`,
      py: `def subsets(nums):
    out = [[]]
    for x in nums:
        size = len(out)
        for i in range(size):
            out.append(out[i] + [x])
    return out`,
      java: `List<List<Integer>> subsets(int[] nums) {
    List<List<Integer>> out = new ArrayList<>();
    out.add(new ArrayList<>());
    for (int x : nums) {
        int size = out.size();
        for (int i = 0; i < size; i++) {
            List<Integer> bigger = new ArrayList<>(out.get(i));
            bigger.add(x);
            out.add(bigger);
        }
    }
    return out;
}`,
      cpp: `vector<vector<int>> subsets(vector<int>& nums) {
    vector<vector<int>> out = {{}};
    for (int x : nums) {
        int size = out.size();
        for (int i = 0; i < size; i++) {
            vector<int> bigger = out[i];
            bigger.push_back(x);
            out.push_back(bigger);
        }
    }
    return out;
}`,
      tries: [{ label: 'Grow while looping', from: 'i < size', to: 'i < out.length', pyFrom: 'for i in range(size):\n            out.append(out[i] + [x])', pyTo: 'for item in out:\n            out.append(item + [x])', javaFrom: 'i < size', javaTo: 'i < out.size()', cppFrom: 'i < size', cppTo: 'i < out.size()', then: 'stuck' }]
    },
    {
      id: 'power', name: 'Fast power', time: 'log n', space: '1', call: 'power(3, 5)', expect: '243', grow: 'power(1, n)',
      js: `function power(base, exponent) {
  let result = 1;
  while (exponent > 0) {
    if (exponent % 2 === 1) result *= base;
    base *= base;
    exponent = Math.floor(exponent / 2);
  }
  return result;
}`,
      py: `def power(base, exponent):
    result = 1
    while exponent > 0:
        if exponent % 2 == 1:
            result *= base
        base *= base
        exponent = exponent // 2
    return result`,
      java: `long power(long base, int exponent) {
    long result = 1;
    while (exponent > 0) {
        if (exponent % 2 == 1) result *= base;
        base *= base;
        exponent = exponent / 2;
    }
    return result;
}`,
      cpp: `long long power(long long base, int exponent) {
    long long result = 1;
    while (exponent > 0) {
        if (exponent % 2 == 1) result *= base;
        base *= base;
        exponent = exponent / 2;
    }
    return result;
}`,
      tries: [{ label: 'Count down by one', from: 'Math.floor(exponent / 2)', to: 'exponent - 1', pyFrom: 'exponent // 2', pyTo: 'exponent - 1', javaFrom: 'exponent / 2', javaTo: 'exponent - 1', cppFrom: 'exponent / 2', cppTo: 'exponent - 1', then: 'wrong' }]
    },
    {
      id: 'primes', name: 'Count primes, the slow way', time: 'n²', space: '1', call: 'primes(20)', expect: '8', grow: 'primes(n)',
      js: `function primes(limit) {
  let count = 0;
  for (let x = 2; x < limit; x++) {
    let prime = true;
    for (let d = 2; d < x; d++) {
      if (x % d === 0) prime = false;
    }
    if (prime) count++;
  }
  return count;
}`,
      py: `def primes(limit):
    count = 0
    for x in range(2, limit):
        prime = True
        for d in range(2, x):
            if x % d == 0:
                prime = False
        if prime:
            count += 1
    return count`,
      java: `int primes(int limit) {
    int count = 0;
    for (int x = 2; x < limit; x++) {
        boolean prime = true;
        for (int d = 2; d < x; d++) {
            if (x % d == 0) prime = false;
        }
        if (prime) count++;
    }
    return count;
}`,
      cpp: `int primes(int limit) {
    int count = 0;
    for (int x = 2; x < limit; x++) {
        bool prime = true;
        for (int d = 2; d < x; d++) {
            if (x % d == 0) prime = false;
        }
        if (prime) count++;
    }
    return count;
}`,
      tries: [{ label: 'Start dividing at 1', from: 'let d = 2', to: 'let d = 1', pyFrom: 'range(2, x)', pyTo: 'range(1, x)', javaFrom: 'int d = 2', javaTo: 'int d = 1', cppFrom: 'int d = 2', cppTo: 'int d = 1', then: 'wrong' }]
    }
  ])
]

const PY = { true: 'True', false: 'False', null: 'None' }
export const forLang = (text, lang) => lang === 'py' ? text.replace(/\b(true|false|null)\b/g, w => PY[w]) : text

// The text to look for and the text to put in, in the language being used.
export const swapFor = (change, lang) => lang === 'js' ? [change.from, change.to] : [change[lang + 'From'] ?? change.from, change[lang + 'To'] ?? change.to]
export function applyTry (code, change, lang = 'js') {
  const [from, to] = swapFor(change, lang)
  return code.includes(from) ? code.replace(from, () => to) : null
}
export const triesFor = (recipe, lang) => (recipe.tries || []).filter(t => t[lang] !== false && applyTry(recipe[lang], t, lang) !== null).map(t => ({ ...t, then: t[lang + 'Then'] || t.then }))
