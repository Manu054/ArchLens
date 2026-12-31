import ast, io, zipfile, re, stat, posixpath
from pathlib import PurePosixPath
from urllib.parse import quote
import httpx
from tree_sitter import Language, Parser
import tree_sitter_javascript as js, tree_sitter_typescript as ts

LIMIT = 12 * 1024**2
languages = dict(
    py="Python",
    js="JavaScript",
    jsx="JavaScript",
    ts="TypeScript",
    tsx="TypeScript",
    java="Java",
    go="Go",
    rs="Rust",
    cpp="C++",
    c="C",
    css="CSS",
    html="HTML",
    rb="Ruby",
    cs="C#",
    php="PHP",
)
ignore = set(
    "node_modules dist build target vendor coverage venv __pycache__ out".split()
)


def github_slug(url, branch=None):
    match = re.fullmatch(
        r"https://github\.com/([\w.-]+/[\w.-]+?)(?:\.git)?/?", url, re.ASCII
    )
    if not match or any(x in (".", "..") for x in match[1].split("/")):
        raise ValueError("Enter a public GitHub repository URL")
    if branch is not None and (
        not branch
        or ".." in branch
        or len(branch) > 255
        or branch.startswith("/")
        or branch.endswith("/")
        or "//" in branch
        or any(c.isspace() for c in branch)
        or "." in branch.split("/")
    ):
        raise ValueError("Invalid branch")
    return match[1]


def github(url, branch=None):
    slug = github_slug(url, branch)
    with httpx.Client(timeout=25) as client:
        if branch is None:
            api = "https://api.github.com/repos/" + slug
            meta = client.get(api).raise_for_status().json()
            branches = (
                client.get(api + "/branches?per_page=100").raise_for_status().json()
            )
            return dict(
                name=slug,
                description=meta["description"],
                language=meta["language"],
                branch=meta["default_branch"],
                branches=list(
                    dict.fromkeys(
                        [meta["default_branch"]] + [b["name"] for b in branches]
                    )
                ),
            )
        data = bytearray()
        with client.stream(
            "GET",
            f"https://codeload.github.com/{slug}/zip/refs/heads/"
            + quote(branch, safe="/"),
        ) as r:
            r.raise_for_status()
            for block in r.iter_bytes(65536):
                data.extend(block)
                if len(data) > LIMIT:
                    raise ValueError("Archive exceeds 12 MiB")
        return bytes(data)


def extract(data, remote=False):
    if len(data) > LIMIT:
        raise ValueError("Archive exceeds 12 MiB")
    sources = {}
    skipped = total = 0
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if len(archive.filelist) > 3000:
            raise ValueError("Over 3000 entries")
        for item in archive.filelist:
            path = PurePosixPath(item.filename.replace("\\", "/"))
            if (
                path.is_absolute()
                or ".." in path.parts
                or ":" in str(path)
                or stat.S_ISLNK(item.external_attr >> 16)
            ):
                raise ValueError("Unsafe archive entry")
            if item.is_dir():
                continue
            total += item.file_size
            if total > 32 * 1024**2:
                raise ValueError("Expanded archive exceeds 32 MiB")
            if remote:
                path = PurePosixPath(*path.parts[1:])
            if (
                any(p.startswith(".") or p.lower() in ignore for p in path.parts)
                or re.search(
                    r"secret|credential|private[_-]?key|password|\.min\.",
                    str(path),
                    re.I,
                )
                or path.suffix[1:] not in languages
                or item.file_size > 256 * 1024
                or len(str(path)) > 400
            ):
                skipped += 1
                continue
            raw = archive.read(item)
            if b"\0" in raw or b"PRIVATE KEY-----" in raw:
                skipped += 1
                continue
            try:
                sources[str(path)] = raw.decode("utf-8-sig")
            except UnicodeError:
                skipped += 1
    if not sources:
        raise ValueError("No supported source files found")
    if len(sources) > 750:
        raise ValueError("Use a smaller project (750 source files maximum)")
    return sources, skipped


def parse(path, code, paths, symbols=True, links=True):
    ext = path.split(".")[-1]
    names = []
    imports = []
    edges = set()
    unknown = []
    error = ""
    folder = posixpath.dirname(path)

    def resolve(label, bases, suffixes):
        if not links:
            return
        for base in bases:
            for suffix in suffixes:
                target = posixpath.normpath(base + suffix)
                if target in paths:
                    if target != path:
                        edges.add(target)
                    return
        unknown.append(label)

    if ext == "py":
        try:
            for node in ast.walk(ast.parse(code)):
                if isinstance(
                    node, (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
                ):
                    names.append(
                        dict(
                            name=node.name,
                            line=node.lineno,
                            kind=(
                                "Class"
                                if isinstance(node, ast.ClassDef)
                                else "Function"
                            ),
                        )
                    )
                elif isinstance(node, (ast.Import, ast.ImportFrom)):
                    for a in node.names:
                        bases = []
                        if isinstance(node, ast.ImportFrom):
                            base = (node.module or "").replace(".", "/")
                            if node.level:
                                base = posixpath.join(
                                    folder, "../" * (node.level - 1), base
                                )
                            bases = [posixpath.join(base, a.name), base]
                        else:
                            bases = [a.name.replace(".", "/")]
                        imports.append(
                            ast.unparse(node)[:300] if len(node.names) == 1 else a.name
                        )
                        if not getattr(node, "level", 0):
                            roots = [
                                "src",
                                folder.split("/")[0],
                                folder.split("/")[0] + "/src",
                            ]
                            bases += [
                                posixpath.join(root, b)
                                for root in roots
                                for b in list(bases)
                            ]
                        resolve(a.name, bases, [".py", "/__init__.py"])
        except (SyntaxError, ValueError, RecursionError):
            error = "Python parse failed"
    elif ext in ("js", "jsx", "ts", "tsx"):
        lang = {"ts": ts.language_typescript, "tsx": ts.language_tsx}.get(
            ext, js.language
        )
        root = Parser(Language(lang())).parse(code.encode()).root_node
        if root.has_error:
            error = "Partial parse"
        stack = [root]
        while stack:
            node = stack.pop()
            stack.extend(reversed(node.named_children))
            name = node.child_by_field_name("name")
            value = node.child_by_field_name("value")
            if name and (
                node.type
                in ("class_declaration", "function_declaration", "method_definition")
                or (
                    node.type == "variable_declarator"
                    and value
                    and value.type == "arrow_function"
                )
            ):
                names.append(
                    dict(
                        name=name.text.decode(),
                        line=node.start_point.row + 1,
                        kind="Class" if node.type.startswith("class") else "Function",
                    )
                )
            src = node.child_by_field_name("source")
            if src and node.type in ("import_statement", "export_statement"):
                label = src.text.decode()[1:-1]
                imports.append(label)
                resolve(
                    label,
                    [posixpath.join(folder, label)] if label.startswith(".") else [],
                    [""]
                    + [
                        d + "." + e
                        for d in ("", "/index")
                        for e in ("ts", "tsx", "js", "jsx")
                    ],
                )
    else:
        error = "Structure only"
    return dict(
        path=path,
        language=languages[ext],
        lines=len(code.splitlines()),
        code=code,
        symbols=names if symbols else [],
        imports=imports,
        links=sorted(edges),
        unknown=unknown,
        error=error,
    )
