import ast, builtins, collections, functools, heapq, json, math, random, sys, time, types, typing

YOU = '<you>'
TRACE = 2000

class Halt(BaseException):
    pass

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
        self.next = 0
        self.steps, self.hits, self.logs, self.frames = [], {}, [], []
        self.inputs, self.keep, self.ids = set(), [], {}
        self.halted = False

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
              ordered=ordered, descending=descending, shuffled=shuffled, word=word, same=same, brackets=brackets, square=square, pairs=pairs, graph=graph, linked=linked, tree=tree,
              _call=_call, _check=_check, _has=_has, _cut=_cut, _add=_add, _each=_each, print=say, input=no_input)
    ns['__name__'] = '__main__'
    return ns

def say(*args, sep=' ', end='\n', file=None, flush=False):
    if len(run.logs) < 200:
        run.logs.append([{'k': 'p', 't': 'text', 'v': sep.join(map(str, args))[:500]}])

def no_input(*_):
    raise RuntimeError("input() can't be used here. Put the value in your code instead.")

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

def execute(code, call, limit, ms, record, n=None):
    global run
    run = r = Run(limit, ms, record)
    source = ast.parse(code)
    quiet = {d.lineno for d in ast.walk(source) if isinstance(d, (ast.FunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom))}
    program = compile(ast.fix_missing_locations(Rewrite().visit(source)), YOU, 'exec')
    ns = namespace()
    base = dict(ns)

    def line(frame, event, arg):
        name = frame.f_code.co_name
        if event == 'return':
            if r.frames and r.frames[-1] is frame: r.frames.pop()
            return line
        if event != 'line' or frame.f_lineno in quiet: return line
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
    try:
        sys.settrace(tracer)
        exec(program, ns)
        if call:
            if n is not None: ns['n'] = n
            value = eval(compile(call, '<call>', 'eval'), ns)
            if isinstance(value, types.GeneratorType): value = list(value)
            if not record: measure(base, value)
    except Halt: kind = 'halt'
    except RecursionError: kind = 'recursion'
    except BaseException as e:
        kind, error = 'error', e
    finally:
        sys.settrace(None)
        sys.setrecursionlimit(old)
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
    return json.dumps({'functions': functions, 'callsOwn': any(calls(d) & (names | {'Solution'}) for d in loose), 'literals': literals, 'pointers': {k: sorted(set(v)) for k, v in pointers.items()}})

def cook(code, call, expect):
    try:
        for text in (call, expect):
            if text: compile(text, '<call>', 'eval')
    except SyntaxError as e: return json.dumps({'kind': 'syntax', 'field': True, 'message': e.msg})
    r, kind, value, error = execute(code, call, 200000, 1500, True)
    out = {'kind': kind, 'steps': r.steps, 'hits': r.hits, 'recorded': r.recorded, 'ops': r.ops, 'line': r.line, 'logs': r.logs}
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

def probe(code, call, n, limit, ms):
    r, kind, _, error = execute(code, call, limit, ms, False, n)
    return json.dumps({'kind': kind, 'ops': r.ops, 'space': r.space, 'message': str(error) if error else ''})
