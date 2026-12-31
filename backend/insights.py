"""Compute repo-specific views from stored snapshots without executing project code."""

import ast
from collections import Counter
from fastapi import APIRouter, Depends, HTTPException
from auth import current, db
from models import Run, Repo, Source, Dependency

router = APIRouter(prefix="/api/runs")


def snapshot(s, u, rid):
    row = s.query(Run).join(Repo).filter(Run.id == rid, Repo.owner == u.id).first()
    if not row:
        raise HTTPException(404, "Snapshot unavailable")
    if row.status != "Complete":
        raise HTTPException(409, "Analysis is not complete")
    return row


def graph(s, rid):
    files = {
        src.id: dict(path=src.path, links=[])
        for src in s.query(Source.id, Source.path)
        .filter_by(run=rid)
        .order_by(Source.path)
    }
    for dep in (
        s.query(Dependency)
        .join(Source)
        .filter(Source.run == rid)
        .order_by(Dependency.target)
    ):
        files[dep.source]["links"].append(dep.target)
    return {f["path"]: f["links"] for f in files.values()}


@router.get("/{rid}/map")
def preview(rid: int, u=Depends(current), s=Depends(db)):
    snapshot(s, u, rid)
    links = graph(s, rid)
    incoming = Counter(t for targets in links.values() for t in targets)
    order = sorted(links, key=lambda p: -(len(links[p]) + incoming[p]))
    # Keep neighboring files together when limiting the preview to six nodes.
    group = []
    for p in order:
        if len(group) >= 6:
            break
        if p not in group:
            group.append(p)
        for q in links[p]:
            if len(group) >= 6:
                break
            if q not in group:
                group.append(q)
    return [dict(path=p, links=[t for t in links[p] if t in group]) for p in group]


def cyclic_nodes(edges):
    """Iterative Kosaraju pass so long import chains don't exhaust Python's stack."""
    reverse = {p: [] for p in edges}
    for p, targets in edges.items():
        for t in targets:
            reverse[t].append(p)
    seen = set()
    order = []
    for p in edges:
        stack = [(p, False)]
        while stack:
            x, exit_node = stack.pop()
            if exit_node:
                order.append(x)
            elif x not in seen:
                seen.add(x)
                stack.append((x, True))
                stack.extend((t, False) for t in edges[x])
    cycles = set()
    while order:
        group = []
        stack = [order.pop()]
        while stack:
            x = stack.pop()
            if x in seen:
                seen.remove(x)
                group.append(x)
                stack.extend(reverse[x])
        if len(group) > 1:
            cycles.update(group)
    return cycles


def decisions(code):
    try:
        tree = ast.parse(code)
    except (ValueError, SyntaxError, RecursionError):
        return None
    count = 0
    for n in ast.walk(tree):
        if isinstance(
            n, (ast.If, ast.IfExp, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler)
        ):
            count += 1
        if isinstance(n, ast.BoolOp):
            count += len(n.values) - 1
    return count


@router.get("/{rid}/quality")
def quality(rid: int, u=Depends(current), s=Depends(db)):
    snap = snapshot(s, u, rid)
    edges = graph(s, rid)
    cycles = cyclic_nodes(edges)
    incoming = Counter(t for targets in edges.values() for t in targets)
    rows = []
    for src in s.query(Source).filter_by(run=rid):
        f = src.data
        p = src.path
        rows.append(
            dict(
                path=p,
                lines=f["lines"],
                incoming=incoming[p],
                outgoing=len(edges[p]),
                cycle=p in cycles,
                decisions=decisions(f["code"]) if f["language"] == "Python" else None,
                unresolved=len(f["unknown"]),
            )
        )
    return dict(
        dependencies=s.get(Repo, snap.repo).options["links"],
        files=sorted(rows, key=lambda x: (not x["cycle"], -x["outgoing"], -x["lines"])),
    )
