import ast, builtins, collections, functools, heapq, json, math, random, sys, time, types, typing

YOU = '<you>'
TRACE = 2000

class Halt(BaseException):
    pass

class Asks(BaseException):
    pass

# What the user types, read by input() and sys.stdin.
class Typed:
    def __init__(self, text=''):
        text = text.replace('\r\n', '\n')
        self.text = text if not text or text.endswith('\n') else text + '\n'
        self.at = self.asked = self.missed = 0
        self.blank = not text.strip()
    def ask(self):
        self.asked += 1
        if self.blank: raise Asks
    def take(self, end):
        self.ask()
        if self.at >= len(self.text): self.missed += 1
        out = self.text[self.at:end]
        self.at = max(self.at, min(end, len(self.text)))
        charge(1 + len(out) // 64)
        return out
    def readline(self, size=-1): return self.take(self.text.find('\n', self.at) + 1 or len(self.text))
    def read(self, size=-1): return self.take(len(self.text) if size is None or size < 0 else self.at + size)
    def readlines(self, hint=-1): return self.read().splitlines(True)
    def __iter__(self): return self
    def __next__(self):
        s = self.readline()
        if not s: raise StopIteration
        return s
    def close(self): pass
    def __enter__(self): return self
    def __exit__(self, *_): pass
    def report(self): return {'asked': self.asked, 'left': bool(self.text[self.at:].strip()), 'trouble': None, 'missed': self.missed}

class Shown:
    def write(self, s):
        put(str(s))
        return len(s)
    def writelines(self, rows):
        for s in rows: put(s)
    def flush(self): pass

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

class Run:
    def __init__(self, limit, ms, record):
        self.limit, self.record = limit, record
        self.deadline = time.perf_counter() + ms / 1000
        self.ops = self.recorded = self.space = self.line = 0
        self.next = self.looks = 0
        self.steps, self.hits, self.logs, self.frames = [], {}, [], []
        self.inputs, self.keep, self.ids = set(), [], {}
        self.halted = False
        self.open = False
        self.typed = Typed()

run = None

def mark(x):
    if run:
        run.inputs.add(id(x))
        run.keep.append(x)
    return x

def charge(n):
    r = run
    r.ops += n
    if r.halted or r.ops > r.limit:
        r.halted = True
        raise Halt

# Inputs of any size, the same ones the JavaScript side has.
def ordered(n): return mark(list(range(n)))
def descending(n): return mark(list(range(n, 0, -1)))
def shuffled(n):
    a, seed = list(range(n)), 7
    for i in range(n - 1, 0, -1):
        seed = seed * 16807 % 2147483647
        j = seed % (i + 1)
        a[i], a[j] = a[j], a[i]
    return mark(a)
def word(n): return mark(''.join('abcdefghijklmnopqrstuvwxyz'[i % 26] for i in range(n)))
def words(n): return mark([''.join('abcdefghijklmnopqrstuvwxyz'[k % 26] for k in (i, i * 7 + i // 26, i // 26)) for i in range(n)])
def brackets(n): return mark(''.join('()'[i % 2] for i in range(n)))
def same(n): return mark('a' * n)
def square(n): return mark([mark([1] * n) for _ in range(n)])
def pairs(n): return mark([mark([i * 2, i * 2 + 1]) for i in range(n)])
def graph(n): return mark([mark([j for j in (i * 2 + 1, i * 2 + 2) if j < n]) for i in range(n)])
def linked(x):
    head = None
    for v in reversed(range(1, x + 1) if isinstance(x, int) else x):
        head = mark(ListNode(v, head))
    return head
def tree(n):
    def build(lo, hi):
        if lo > hi: return None
        mid = (lo + hi) // 2
        return mark(TreeNode(mid, build(lo, mid - 1), build(mid + 1, hi)))
    return build(1, n)

# A plain Python cache, because the built-in one uses the browser's small C stack when code recurses.
def lru_cache(maxsize=128, typed=False):
    def wrap(f):
        memo = {}
        @functools.wraps(f)
        def cached(*args):
            if args not in memo: memo[args] = f(*args)
            return memo[args]
        cached.memo = memo
        return cached
    return wrap(maxsize) if callable(maxsize) else wrap
functools.lru_cache = lru_cache
functools.cache = lambda f: lru_cache()(f)

def size(x):
    try: return len(x)
    except TypeError: return 0

NATIVE = (types.BuiltinFunctionType, types.MethodDescriptorType, type)
NAMES = {'sorted', 'list', 'set', 'tuple', 'dict', 'frozenset', 'sum', 'min', 'max', 'any', 'all', 'Counter', 'deque'}
METHODS = {'index', 'count', 'pop', 'insert', 'remove', 'copy', 'extend', 'reverse', 'sort', 'join', 'split', 'replace', 'find', 'heappush', 'heappop', 'heapify', 'update', 'union'}

def _call(f, *args, **kw):
    if not isinstance(f, NATIVE): return f(*args, **kw)
    name, me = getattr(f, '__name__', ''), getattr(f, '__self__', None)
    before = size(me)
    out = f(*args, **kw)
    first = args[0] if args else None
    if name in ('sorted', 'sort'):
        n = size(out) if name == 'sorted' else before
        charge(int(n * math.log2(max(2, n))))
    elif name in ('heappush', 'heappop'): charge(int(math.log2(max(2, size(first)))))
    elif name == 'pop':
        if isinstance(me, list) and args: charge(max(1, before - (first if first >= 0 else before + first)))
    elif name == 'insert': charge(max(1, before - (first if isinstance(first, int) and first >= 0 else 0)))
    elif name in ('index', 'find'): charge(out + 1 if out >= 0 else before)
    elif name in ('count', 'remove', 'copy', 'reverse', 'split', 'replace'): charge(before)
    elif name == 'join': charge(size(out))
    elif name in ('min', 'max') and len(args) > 1: pass
    elif first is not None and not isinstance(first, types.GeneratorType): charge(size(first))
    return out

def _check():
    if run.halted: raise Halt

def _has(x, box):
    if isinstance(box, (list, tuple, str, collections.deque)):
        hit = x in box
        charge(box.index(x) + 1 if hit else len(box))
        return hit
    return x in box

def _cut(x):
    charge(size(x))
    return x

def _add(a, b):
    out = a + b
    if type(out) in (list, str, tuple): charge(len(out))
    return out

def _each(items):
    for x in items:
        charge(1)
        yield x

class Rewrite(ast.NodeTransformer):
    def wrap(self, name, node, *args):
        return ast.copy_location(ast.Call(ast.Name(name, ast.Load()), list(args), []), node)
    def visit_Call(self, node):
        self.generic_visit(node)
        f = node.func
        if (isinstance(f, ast.Name) and f.id in NAMES | METHODS) or (isinstance(f, ast.Attribute) and f.attr in METHODS):
            return ast.copy_location(ast.Call(ast.Name('_call', ast.Load()), [f, *node.args], node.keywords), node)
        return node
    def visit_Compare(self, node):
        self.generic_visit(node)
        if len(node.ops) == 1 and isinstance(node.ops[0], (ast.In, ast.NotIn)):
            out = self.wrap('_has', node, node.left, node.comparators[0])
            return out if isinstance(node.ops[0], ast.In) else ast.copy_location(ast.UnaryOp(ast.Not(), out), node)
        return node
    def visit_Subscript(self, node):
        self.generic_visit(node)
        return self.wrap('_cut', node, node) if isinstance(node.slice, ast.Slice) and isinstance(node.ctx, ast.Load) else node
    def visit_BinOp(self, node):
        self.generic_visit(node)
        return self.wrap('_add', node, node.left, node.right) if isinstance(node.op, ast.Add) else node
    def visit_comprehension(self, node):
        self.generic_visit(node)
        node.iter = self.wrap('_each', node.iter, node.iter)
        return node
    # A bare except would swallow the stop signal, so it passes it on first.
    def visit_ExceptHandler(self, node):
        self.generic_visit(node)
        if node.type is None or (isinstance(node.type, ast.Name) and node.type.id == 'BaseException'):
            node.body.insert(0, ast.copy_location(ast.Expr(self.wrap('_check', node.body[0])), node.body[0]))
        return node
    # Type hints are never run, so they are left alone.
    def visit_arg(self, node): return node
    def visit_FunctionDef(self, node):
        returns, node.returns = node.returns, None
        self.generic_visit(node)
        node.returns = returns
        return node

def namespace():
    ns = {k: getattr(typing, k) for k in ('Any', 'Callable', 'Dict', 'Iterable', 'List', 'Optional', 'Set', 'Tuple', 'Union')}
    ns.update(ListNode=ListNode, TreeNode=TreeNode, deque=collections.deque, defaultdict=collections.defaultdict, Counter=collections.Counter,
              heapq=heapq, math=math, random=random, lru_cache=lru_cache, cache=functools.cache, inf=math.inf, collections=collections, functools=functools,
              ordered=ordered, descending=descending, shuffled=shuffled, word=word, words=words, same=same, brackets=brackets, square=square, pairs=pairs, graph=graph, linked=linked, tree=tree,
              _call=_call, _check=_check, _has=_has, _cut=_cut, _add=_add, _each=_each, print=say, input=typed_line, open=open_typed)
    ns['__name__'] = '__main__'
    return ns

def say(*args, sep=' ', end='\n', file=None, flush=False):
    put((sep if sep is not None else ' ').join(map(str, args)) + ('\n' if end is None else end))

# Printed text, kept line by line. A line stays open until it ends.
def put(text):
    r = run
    for piece in text.splitlines(True):
        body = piece.rstrip('\n')
        if r.open: r.logs[-1][0]['v'] = (r.logs[-1][0]['v'] + body)[:500]
        elif len(r.logs) < 200: r.logs.append([{'k': 'p', 't': 'text', 'v': body[:500]}])
        r.open = not piece.endswith('\n') and len(r.logs) < 200

def typed_line(prompt='', /):
    row = run.typed.readline()
    if not row: raise EOFError('EOF when reading a line')
    return row.rstrip('\n')

def open_typed(name=0, *_, **__):
    if name in (0, '/dev/stdin'): return run.typed
    raise RuntimeError("DOSA has no files. Only typed input can be read, with input() or sys.stdin.")

def snapshot(root):
    budget, path = [500], set()
    def go(v, depth):
        if v is None: return {'k': 'p', 't': 'null', 'v': 'None'}
        if isinstance(v, (bool, int, float, str, complex)):
            text = repr(v[:60] + '…' if isinstance(v, str) and len(v) > 60 else v) if not isinstance(v, int) or abs(v) < 10 ** 60 else 'a huge number'
            return {'k': 'p', 't': 'number' if type(v) in (int, float) else 'text', 'v': text}
        i = run.ids.setdefault(id(v), len(run.ids) + 1)
        run.keep.append(v)
        if id(v) in path: return {'k': 'ref', 'id': i}
        budget[0] -= 1
        if depth > 24 or budget[0] < 0: return {'k': 'more', 'id': i}
        path.add(id(v))
        if isinstance(v, (list, tuple, collections.deque)):
            out = {'k': 'a', 'id': i, 'n': len(v), 'items': [go(x, depth + 1) for _, x in zip(range(60), v)]}
        elif isinstance(v, (set, frozenset)):
            out = {'k': 's', 'id': i, 'n': len(v), 'items': [go(x, depth + 1) for _, x in zip(range(60), v)]}
        elif isinstance(v, dict):
            out = {'k': 'm', 'id': i, 'n': len(v), 'items': [[go(a, depth + 1), go(b, depth + 1)] for _, (a, b) in zip(range(60), v.items())]}
        elif hasattr(v, '__dict__'):
            out = {'k': 'o', 'id': i, 'name': type(v).__name__, 'items': [[a, go(b, depth + 1)] for a, b in list(vars(v).items())[:30] if not callable(b)]}
        else:
            out = {'k': 'p', 't': 'text', 'v': repr(v)[:60]}
        path.discard(id(v))
        return out
    return go(root, 0)

def hidden(name, v):
    return name.startswith('__') or isinstance(v, (types.ModuleType, type)) or callable(v) or (name == 'self' and not getattr(v, '__dict__', None))

def visible(frame, base):
    seen = {}
    for scope in ([frame.f_locals] if frame.f_code.co_name == '<module>' else [frame.f_locals, frame.f_globals]):
        for name, v in list(scope.items()):
            if name in seen or hidden(name, v) or (name in base and base[name] is v): continue
            seen[name] = v
    return seen

PLAIN = (int, float, bool, type(None), complex)
def measure(base, answer=None):
    r = run
    seen, total, todo = set(), max(0, len(r.frames) - 1), [answer]
    for f in r.frames: todo.extend(visible(f, base).values())
    while todo:
        v = todo.pop()
        if isinstance(v, PLAIN) or id(v) in seen or id(v) in r.inputs or callable(v): continue
        seen.add(id(v))
        if isinstance(v, str): total += len(v) if len(v) > 1 else 0
        elif isinstance(v, dict):
            total += len(v)
            todo.extend(x for x in v.values() if not isinstance(x, PLAIN))
        elif isinstance(v, (list, tuple, set, frozenset, collections.deque)):
            total += len(v)
            if not isinstance(v, (set, frozenset)): todo.extend(x for x in v if not isinstance(x, PLAIN))
        elif hasattr(v, '__dict__'):
            total += max(1, len(vars(v)))
            todo.extend(vars(v).values())
    r.space = max(r.space, total)

def execute(code, call, limit, ms, record, n=None, typed=''):
    global run
    run = r = Run(limit, ms, record)
    r.typed = Typed(typed)
    source = ast.parse(code)
    quiet = {d.lineno for d in ast.walk(source) if isinstance(d, (ast.FunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom))}
    program = compile(ast.fix_missing_locations(Rewrite().visit(source)), YOU, 'exec')
    ns = namespace()
    base = dict(ns)

    def line(frame, event, arg):
        name = frame.f_code.co_name
        if event == 'return':
            if r.frames and r.frames[-1] is frame:
                # One exact look as the outermost call ends, when its lists are usually fullest.
                if not record and r.looks < 40 and sum(f.f_code.co_name != '<module>' for f in r.frames) == 1:
                    r.looks += 1
                    measure(base)
                r.frames.pop()
            return line
        if event != 'line' or not frame.f_lineno or frame.f_lineno in quiet: return line
        r.line = frame.f_lineno
        r.ops += 1
        if r.halted or r.ops > limit or (r.ops & 1023 == 0 and time.perf_counter() > r.deadline):
            r.halted = True
            raise Halt
        if not record:
            if r.ops >= r.next:
                r.next = r.ops + 1 + (r.ops >> 5)
                measure(base)
            return line
        r.recorded += 1
        r.hits[r.line] = r.hits.get(r.line, 0) + 1
        if len(r.steps) < TRACE and time.perf_counter() < r.deadline - ms / 2500:
            sys.setrecursionlimit(1500)
            try:
                r.steps.append({'line': r.line, 'vars': [[k, snapshot(v)] for k, v in visible(frame, base).items()],
                                'stack': ['main'] + [f.f_code.co_name for f in r.frames if f.f_code.co_name != '<module>'], 'logs': len(r.logs)})
            finally: sys.setrecursionlimit(1300)
        return line

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != YOU: return None
        if frame.f_code.co_name != '<genexpr>': r.frames.append(frame)
        return line

    value = error = None
    kind = 'done'
    old = sys.getrecursionlimit()
    sys.setrecursionlimit(1300)
    pipes = sys.stdin, sys.stdout
    try:
        sys.stdin, sys.stdout = r.typed, Shown()
        sys.settrace(tracer)
        exec(program, ns)
        if call:
            if n is not None: ns['n'] = n
            value = eval(compile(call, '<call>', 'eval'), ns)
            if isinstance(value, types.GeneratorType): value = list(value)
            if not record: measure(base, value)
    except Halt: kind = 'halt'
    except Asks: pass
    except SystemExit: pass
    except RecursionError: kind = 'recursion'
    except BaseException as e:
        kind, error = 'error', e
    finally:
        sys.settrace(None)
        sys.stdin, sys.stdout = pipes
        sys.setrecursionlimit(old)
    if r.typed.asked and r.typed.blank: kind, error = 'asks', None
    if r.halted: kind = 'halt'
    return r, kind, value, error

def equal(a, b):
    if isinstance(a, (ListNode, TreeNode)):
        todo = [(a, b)]
        while todo:
            x, y = todo.pop()
            if x is y: continue
            if type(x) is not type(y): return False
            if not isinstance(x, (ListNode, TreeNode)):
                if x != y: return False
            else: todo.extend((v, getattr(y, k, None)) for k, v in vars(x).items())
        return True
    if isinstance(a, tuple) and isinstance(b, list): a = list(a)
    return a == b

COMPARE = {ast.Eq: 'equals', ast.NotEq: 'is different from', ast.Lt: 'is less than', ast.Gt: 'is greater than', ast.LtE: 'is at most', ast.GtE: 'is at least',
           ast.In: 'is in', ast.NotIn: 'is not in', ast.Is: 'is', ast.IsNot: 'is not'}

# Says what each line does in plain words. Code inside a sentence is wrapped in ⟦ ⟧.
def explain(code, t):
    lines, rows = {}, code.split('\n')
    def c(n):
        text = ' '.join((ast.get_source_segment(code, n) or ast.unparse(n)).split())
        return '⟦' + (text[:69] + '…' if len(text) > 70 else text) + '⟧'
    def add(n, text): lines[n.lineno] = f'{lines[n.lineno]} {text}' if n.lineno in lines else text
    def lower(s): return s if s[0] == '⟦' else s[0].lower() + s[1:]
    def both(x): return x[0] if len(x) == 1 else ', '.join(x[:-1]) + ' and ' + x[-1] if x else ''
    def cond(n):
        if isinstance(n, ast.BoolOp) and not any(isinstance(v, ast.BoolOp) for v in n.values):
            return (', and ' if isinstance(n.op, ast.And) else ', or ').join(map(cond, n.values))
        if isinstance(n, ast.Compare) and len(n.ops) == 1: return f'{c(n.left)} {COMPARE[type(n.ops[0])]} {c(n.comparators[0])}'
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            return f'{c(n.operand)} is empty, zero or false' if isinstance(n.operand, (ast.Name, ast.Attribute, ast.Subscript)) else f'{c(n.operand)} is false'
        if isinstance(n, (ast.Name, ast.Attribute, ast.Subscript)): return f'{c(n)} is not empty, zero or false'
        return f'{c(n)} is true'
    def method(n): return n.func.attr if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) else None
    def reads(v):
        if not isinstance(v, ast.Call): return None
        f = v.func.id if isinstance(v.func, ast.Name) else None
        if f == 'input' or c(v.func) == '⟦sys.stdin.readline⟧': return 'the next typed line'
        if c(v.func) in ('⟦sys.stdin.read⟧', '⟦sys.stdin.readlines⟧', '⟦stdin.read⟧'): return 'everything that was typed'
        if method(v) in ('strip', 'rstrip', 'split', 'splitlines') and reads(v.func.value): return reads(v.func.value) + (', cut into pieces' if 'split' in method(v) and 'cut' not in reads(v.func.value) else '')
        if f in ('int', 'float') and len(v.args) == 1 and reads(v.args[0]): return reads(v.args[0]) + ' as a number'
        if f in ('list', 'tuple') and len(v.args) == 1 and reads(v.args[0]): return reads(v.args[0])
        if f == 'map' and len(v.args) == 2 and reads(v.args[1]): return reads(v.args[1]).split(',')[0] + (' as numbers' if c(v.args[0]) in ('⟦int⟧', '⟦float⟧') else '')
    def store(target, v, first):
        name = c(target)
        if reads(v) and not isinstance(target, (ast.Subscript, ast.Attribute)):
            return f'Read {reads(v)} and call it {name}.' if not isinstance(target, ast.Tuple) else f'Read {reads(v)}, and call them {both([c(x) for x in target.elts])}.'
        inside = isinstance(target, (ast.Subscript, ast.Attribute))
        if isinstance(v, ast.Call) and isinstance(v.func, ast.Name) and not v.args and v.func.id == 'set': return f'Make an empty set called {name}. A set keeps each value only once.'
        if not inside and ((isinstance(v, ast.Dict) and not v.keys) or (isinstance(v, ast.Call) and isinstance(v.func, ast.Name) and v.func.id == 'dict' and not v.args and not v.keywords)): return f'Make an empty map called {name}. A map remembers a value for each key.'
        if not inside and isinstance(v, ast.List) and not v.elts: return f'Make an empty list called {name}.'
        if method(v) == 'pop' and not v.args: return f'Take the last item off {c(v.func.value)} and call it {name}.'
        if method(v) == 'popleft': return f'Take the first item off {c(v.func.value)} and call it {name}.'
        if isinstance(v, ast.Constant) and v.value is None: return f'Set {name} to {c(v)}, which means nothing.'
        if isinstance(v, ast.Constant) or isinstance(v, ast.UnaryOp) and isinstance(v.operand, ast.Constant): return f'Start {name} at {c(v)}.' if first and not inside else f'Set {name} to {c(v)}.'
        if inside: return f'Put {c(v)} into {name}.'
        if not first: return f'Change {name} to {c(v)}.'
        if isinstance(v, ast.Call) and isinstance(v.func, ast.Name): return f'Call {c(v)} and keep its answer as {name}.'
        if isinstance(v, (ast.Name, ast.Attribute, ast.Subscript)): return f'Read {c(v)} and call it {name}.'
        if isinstance(v, (ast.List, ast.Dict, ast.Set, ast.Tuple, ast.ListComp, ast.SetComp, ast.DictComp)): return f'Make {c(v)} and call it {name}.'
        return f'Work out {c(v)} and call it {name}.'
    def express(n):
        if isinstance(n, ast.Call):
            if reads(n): return f"Read {reads(n)} and don't keep it."
            args, name = [c(a) for a in n.args], method(n)
            on = c(n.func.value) if name else ''
            if isinstance(n.func, ast.Name) and n.func.id == 'print': return f"Print {both(args) or 'an empty line'}."
            if on == '⟦heapq⟧' and name == 'heappush' and len(args) == 2: return f'Add {args[1]} to the heap {args[0]}, which keeps the smallest item first.'
            if args:
                if name == 'append': return f'Add {args[0]} to the end of {on}.'
                if name == 'appendleft': return f'Add {args[0]} to the front of {on}.'
                if name == 'extend': return f'Add every item of {args[0]} to the end of {on}.'
                if name == 'add': return f'Add {args[0]} to {on}.'
                if name in ('remove', 'discard'): return f'Remove {args[0]} from {on}.'
                if name == 'insert' and len(args) == 2: return f'Put {args[1]} into {on} at position {args[0]}. The items after it have to move along.'
            if name == 'pop' and not args: return f'Take the last item off {on}.'
            if name == 'popleft': return f'Take the first item off {on}.'
            if name == 'sort': return f'Sort {on} in place.'
            if name == 'reverse': return f'Turn {on} back to front.'
            return f'Call {c(n)}.'
        return f'Run {c(n)}.'
    known = [set()]
    def body(list_, before=''):
        for s in list_: visit(s, before)
    def simple(n):
        if isinstance(n, ast.Return): return f'Give back {c(n.value)} and leave this function.' if n.value else 'Leave this function.'
        if isinstance(n, ast.Break): return 'Stop the loop here.'
        if isinstance(n, ast.Continue): return 'Skip the rest and start the next round of the loop.'
        if isinstance(n, ast.Pass): return 'Do nothing here.'
        if isinstance(n, ast.Raise): return f'Stop with an error: {c(n.exc)}.' if n.exc else 'Pass the error on.'
        if isinstance(n, ast.Expr): return express(n.value)
        if isinstance(n, ast.AugAssign):
            a, b = c(n.target), c(n.value)
            if isinstance(n.op, ast.Add): return f'Add {b} to {a}.'
            if isinstance(n.op, ast.Sub): return f'Take {b} away from {a}.'
            if isinstance(n.op, ast.Mult): return f'Multiply {a} by {b}.'
            return f'Update {a}: {c(n)}.'
        if isinstance(n, ast.Assign):
            a, v = n.targets[0], n.value
            if isinstance(a, ast.Tuple) and isinstance(v, ast.Tuple) and len(a.elts) == len(v.elts) == 2 and c(a.elts[0]) == c(v.elts[1]) and c(a.elts[1]) == c(v.elts[0]): return f'Swap {c(a.elts[0])} and {c(a.elts[1])}.'
            if len(n.targets) > 1: return f'Set {both([c(x) for x in n.targets])} to {c(v)}.'
            first = c(a) not in known[-1]
            known[-1].add(c(a))
            return store(a, v, first)
        if isinstance(n, ast.AnnAssign) and n.value: return store(n.target, n.value, True)
        if isinstance(n, (ast.Import, ast.ImportFrom)): return f'Load tools with {c(n)}.'
        if isinstance(n, (ast.Global, ast.Nonlocal)): return f"Use {both(['⟦' + x + '⟧' for x in n.names])} from outside this function."
        return None
    def visit(n, before=''):
        if isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant): return
        text = simple(n)
        if text: return add(n, before + lower(text) if before else text)
        if isinstance(n, ast.FunctionDef):
            names = ['⟦' + a.arg + '⟧' for a in n.args.args if a.arg != 'self']
            add(n, f"Set up a function called ⟦{n.name}⟧{' that takes ' + both(names) if names else ''}. Nothing in it runs until it is called.")
            known.append({'⟦' + a.arg + '⟧' for a in n.args.args})
            body(n.body)
            known.pop()
        elif isinstance(n, ast.ClassDef):
            add(n, f'Describe a kind of object called ⟦{n.name}⟧.')
            body(n.body)
        elif isinstance(n, ast.If):
            other = rows[n.lineno - 1].lstrip().startswith('elif')
            same = n.body[0].lineno == n.lineno and simple(n.body[0])
            add(n, ('Otherwise, check' if other else 'Check') + f' whether {cond(n.test)}. ' + (f'If so, {lower(same)}' if same else 'The lines inside run only if this is true.'))
            if not same: body(n.body)
            body(n.orelse)
        elif isinstance(n, ast.While):
            add(n, f'Keep repeating the lines inside for as long as {cond(n.test)}.')
            body(n.body + n.orelse)
        elif isinstance(n, ast.For):
            x, it = c(n.target), n.iter
            if isinstance(it, ast.Call) and isinstance(it.func, ast.Name) and it.func.id == 'range' and it.args:
                a = [c(v) for v in it.args]
                text = f'Loop: count {x} from ⟦0⟧ up to, but not including, {a[0]}.' if len(a) == 1 else f'Loop: count {x} from {a[0]} up to, but not including, {a[1]}.' if len(a) == 2 else f'Loop: count {x} from {a[0]} in steps of {a[2]}, stopping before {a[1]}.'
            else: text = f'Take each item of {c(it)} in turn and call it {x}.'
            add(n, text)
            known[-1].add(x)
            body(n.body + n.orelse)
        elif isinstance(n, ast.Try):
            add(n, 'Try the lines inside. If one breaks, carry on from the ⟦except⟧ part.')
            body(n.body)
            for handler in n.handlers: body(handler.body)
            body(n.orelse + n.finalbody)
        elif isinstance(n, ast.With):
            add(n, f'Use {both([c(i.context_expr) for i in n.items])} for the lines inside.')
            body(n.body)
    body(t.body)
    return lines

def analyze(code):
    try: t = ast.parse(code)
    except SyntaxError as e: return json.dumps({'syntax': True, 'line': e.lineno, 'message': e.msg})
    found, literals = [], []
    owner = {}
    for d in t.body:
        if isinstance(d, ast.FunctionDef): found.append((d, None))
        elif isinstance(d, ast.ClassDef):
            methods = [m for m in d.body if isinstance(m, ast.FunctionDef) and not m.name.startswith('__')]
            if d.name == 'Solution' and methods:
                for m in methods: found.append((m, d.name))
        elif isinstance(d, (ast.Assign, ast.AnnAssign)) and d.value is not None:
            target = d.targets[0] if isinstance(d, ast.Assign) else d.target
            v = d.value
            kind = 'list' if isinstance(v, ast.List) and v.elts and all(isinstance(x, (ast.Constant, ast.UnaryOp)) for x in v.elts) else None
            if isinstance(v, ast.Constant): kind = 'word' if isinstance(v.value, str) and len(v.value) > 1 else 'int' if type(v.value) is int else None
            if kind and isinstance(target, ast.Name):
                literals.append({'name': target.id, 'kind': kind, 'at': [v.lineno, v.col_offset, v.end_lineno, v.end_col_offset]})
    names = {f.name for f, _ in found}
    def calls(node):
        return {c.func.id if isinstance(c.func, ast.Name) else c.func.attr for c in ast.walk(node) if isinstance(c, ast.Call) and isinstance(c.func, (ast.Name, ast.Attribute))}
    loose = [d for d in t.body if not isinstance(d, (ast.FunctionDef, ast.ClassDef))]
    functions = []
    for f, cls in found:
        params = [a for a in f.args.args if a.arg != 'self' or not cls]
        required = len(params) - len(f.args.defaults)
        used = {a.arg: set() for a in params}
        for x in ast.walk(f):
            if isinstance(x, ast.Attribute) and isinstance(x.value, ast.Name) and x.value.id in used: used[x.value.id].add('.' + x.attr)
            if isinstance(x, ast.Subscript) and isinstance(x.value, ast.Name) and x.value.id in used: used[x.value.id].add('[]')
            if isinstance(x, ast.Subscript) and isinstance(x.value, ast.Subscript) and isinstance(x.value.value, ast.Name) and x.value.value.id in used and not isinstance(x.value.slice, ast.Slice): used[x.value.value.id].add('[][]')
            if isinstance(x, (ast.For, ast.comprehension)):
                if isinstance(x.iter, ast.Name) and x.iter.id in used: used[x.iter.id].add('each')
                if isinstance(x.iter, ast.Subscript) and isinstance(x.iter.value, ast.Name) and x.iter.value.id in used: used[x.iter.value.id].add('each[]')
            if isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id in ('len', 'sorted', 'sum', 'min', 'max', 'enumerate', 'set', 'list', 'reversed'):
                for a in x.args[:1]:
                    if isinstance(a, ast.Name) and a.id in used: used[a.id].add('each')
        functions.append({'name': f.name, 'owner': cls, 'params': [{'name': a.arg, 'hint': ast.unparse(a.annotation) if a.annotation else '', 'uses': sorted(used[a.arg])} for a in params[:required]],
                          'helper': any(f.name in calls(g) for g, _ in found if g is not f)})
    pointers = {}
    for x in ast.walk(t):
        if isinstance(x, ast.Subscript) and isinstance(x.value, ast.Name) and isinstance(x.slice, ast.Name): pointers.setdefault(x.value.id, []).append(x.slice.id)
    return json.dumps({'lines': explain(code, t), 'functions': functions, 'callsOwn': any(calls(d) & (names | {'Solution'}) for d in loose), 'literals': literals, 'pointers': {k: sorted(set(v)) for k, v in pointers.items()}})

def cook(code, call, expect, typed=''):
    try:
        for text in (call, expect):
            if text: compile(text, '<call>', 'eval')
    except SyntaxError as e: return json.dumps({'kind': 'syntax', 'field': True, 'message': e.msg})
    r, kind, value, error = execute(code, call, 200000, 1500, True, typed=typed)
    out = {'kind': kind, 'steps': r.steps, 'hits': r.hits, 'recorded': r.recorded, 'ops': r.ops, 'line': r.line, 'logs': r.logs, 'typed': r.typed.report()}
    if error is not None:
        lines, tb = [], error.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == YOU: lines.append(tb.tb_lineno)
            tb = tb.tb_next
        out['line'] = lines[-1] if lines else None
        out['message'] = f'{type(error).__name__}: {error}'
    elif kind == 'done':
        out['got'] = snapshot(value)
        if expect:
            kept = value
            got = json.dumps(out['got'])
            want = execute('', expect, 200000, 1500, False)
            if want[3] is not None: return json.dumps({'kind': 'syntax', 'field': True, 'message': str(want[3])})
            out['want'] = snapshot(want[2])
            out['same'] = equal(kept, want[2])
    return json.dumps(out)

def probe(code, call, n, limit, ms, typed=''):
    r, kind, _, error = execute(code, call, limit, ms, False, n, typed)
    return json.dumps({'kind': kind, 'ops': r.ops, 'space': r.space, 'message': str(error) if error else ''})
