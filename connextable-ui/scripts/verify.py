"""Queue local UI verification on macOS and Linux."""

import argparse
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import re
import shlex
import signal
import stat
import subprocess
import sys
import time


ROOT = Path(__file__).resolve().parents[1]
QUEUE_DIRECTORY = Path("/tmp") / f"connextable-ui-verification-{os.getuid()}"
POLL_SECONDS = 2
MAX_LOAD_PER_CPU = 0.75
MIN_FREE_MEMORY = 20

UI = ("pnpm", "--filter", "@connextable/ui")
DOCS = ("pnpm", "--filter", "@connextable/ui-docs")
COMMANDS = {
    "copy": ("pnpm", "check:copy"),
    "styles": (*UI, "check:styles"),
    "ui-build": (*UI, "build"),
    "docs-styles": (*DOCS, "check:styles"),
    "ui-tests": (*UI, "exec", "node", "--test", "--test-concurrency=1", "tests/*.test.mjs"),
    "docs-examples": (*DOCS, "test:examples"),
    "types": (*DOCS, "exec", "nuxt", "typecheck"),
    "build": (*DOCS, "exec", "nuxt", "generate"),
    "docs-references": ("node", "scripts/check-catalog-references.ts"),
    "npm-package": ("node", "scripts/pack-npm-release.mjs"),
    "npm-types": ("node", "scripts/check-npm-types.mjs"),
    "queue-tests": ("python3", "-B", "scripts/verify_test.py"),
}
CHECKS = {name: {name} for name in COMMANDS if name not in ("copy", "ui-build", "docs-styles")}
# The documentation style check reads the built UI stylesheet and style checker.
CHECKS["styles"].update(("ui-build", "docs-styles"))
for name in ("types", "build"):
    CHECKS[name].update(("copy", "ui-build", "docs-examples", "docs-styles"))
for name in ("ui-tests", "npm-package"):
    CHECKS[name].add("ui-build")


class DuplicateRequest(Exception):
    pass


class VerificationQueue:
    def __init__(self, directory):
        self.directory = directory
        directory.mkdir(mode=0o700, exist_ok=True)
        info = directory.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
            raise RuntimeError(f"Invalid verification queue directory: {directory}")

    @contextmanager
    def lock(self):
        with (self.directory / "queue.lock").open("a+") as gate:
            fcntl.flock(gate, fcntl.LOCK_EX)
            yield

    def pending(self):
        # The caller holds the queue lock while reading and removing tickets.
        jobs = []
        for path in sorted(self.directory.glob("*.job")):
            with path.open("r+") as ticket:
                try:
                    fcntl.flock(ticket, fcntl.LOCK_EX | fcntl.LOCK_NB)
                except BlockingIOError:
                    jobs.append((path.name, json.load(ticket)))
                else:
                    path.unlink()
        return jobs

    @contextmanager
    def enqueue(self, request):
        with self.lock():
            if any(pending == request for _, pending in self.pending()):
                raise DuplicateRequest
            path = self.directory / f"{time.monotonic_ns():020d}-{os.getpid()}.job"
            ticket = path.open("x+")
            try:
                fcntl.flock(ticket, fcntl.LOCK_EX)
                json.dump(request, ticket)
                ticket.flush()
            except BaseException:
                ticket.close()
                path.unlink()
                raise
        try:
            yield path.name, ticket.fileno()
        finally:
            with self.lock():
                path.unlink()
                ticket.close()

    def position(self, name):
        with self.lock():
            return [job for job, _ in self.pending()].index(name)


def free_memory_percent():
    if sys.platform == "darwin":
        result = subprocess.run(
            ["/usr/bin/memory_pressure", "-Q"],
            capture_output=True, text=True, timeout=5, check=True,
            env={**os.environ, "LC_ALL": "C"},
        )
        match = re.search(r"System-wide memory free percentage:\s*(\d+)%", result.stdout)
        if match:
            return int(match[1])
    elif sys.platform == "linux":
        values = {}
        for line in Path("/proc/meminfo").read_text().splitlines():
            field, _, value = line.partition(":")
            if field in ("MemAvailable", "MemTotal"):
                values[field] = int(value.split()[0])
        if values.get("MemTotal") and "MemAvailable" in values:
            return 100 * values["MemAvailable"] / values["MemTotal"]
    raise RuntimeError("Could not read available host memory.")


def resource_wait():
    load = os.getloadavg()[0]
    limit = MAX_LOAD_PER_CPU * (os.cpu_count() or 1)
    if load > limit:
        return "load", f"waiting for host load to fall (1-minute load {load:.1f}; limit {limit:.1f})"
    memory = free_memory_percent()
    if memory < MIN_FREE_MEMORY:
        return "memory", f"waiting for available memory ({memory:.0f}%; minimum {MIN_FREE_MEMORY}%)"
    return None, ""


def plan_checks(checks, extra):
    selected = set().union(*(CHECKS[check] for check in checks))
    if "ui-build" in selected:
        selected.discard("styles")  # The UI package build already checks styles.
    plan = {name: command for name, command in COMMANDS.items() if name in selected}
    for name in ("npm-package", "npm-types"):
        if name in plan:
            plan[name] += tuple(extra)
    return plan


def run_plan(plan, queue):
    request = {"worktree": str(ROOT), "commands": list(map(list, plan.values()))}
    env = {**os.environ, "CONNEXTABLE_LOCAL_VERIFY": "1", "UV_THREADPOOL_SIZE": "2", "RAYON_NUM_THREADS": "2"}
    interrupted = None
    child = None

    def cancel(number, _frame):
        nonlocal interrupted
        interrupted = number
        if child is not None:
            try:
                child.send_signal(number)
            except ProcessLookupError:
                pass

    signals = (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)
    previous = {number: signal.signal(number, cancel) for number in signals}
    try:
        with queue.enqueue(request) as (ticket, fd):
            position = queue.position(ticket)
            if position:
                report(f"queued behind {position} request(s)")
            while not interrupted and position:
                time.sleep(POLL_SECONDS)
                position = queue.position(ticket)

            # Lower the verification process and its children without changing the caller.
            try:
                os.setpriority(os.PRIO_PROCESS, 0, max(10, os.getpriority(os.PRIO_PROCESS, 0)))
            except PermissionError:
                report("process priority cannot be lowered in this environment")
            for name, command in plan.items():
                last_reason = None
                while not interrupted:
                    reason, message = resource_wait()
                    if reason is None:
                        break
                    if reason != last_reason:
                        report(message)
                        last_reason = reason
                    time.sleep(POLL_SECONDS)
                if interrupted:
                    break
                report(f"running {name}")
                # Keep the child in Devtools' process group. It also retains the
                # ticket lock if this supervisor exits before the child does.
                child = subprocess.Popen(command, cwd=ROOT, env=env, pass_fds=(fd,))
                if interrupted:
                    cancel(interrupted, None)
                status = child.wait()
                child = None
                if interrupted:
                    break
                if status:
                    return 128 - status if status < 0 else status
    finally:
        for number, handler in previous.items():
            signal.signal(number, handler)
    return 128 + interrupted if interrupted else 0


def report(message):
    print(f"verify: {message}", file=sys.stderr, flush=True)


def main(arguments):
    parser = argparse.ArgumentParser(
        prog="devtools run verify",
        description="Choose one or more local checks. Requests run one at a time in submission order.",
        epilog="Package arguments follow -- (npm-package -- DIRECTORY, npm-types -- DIRECTORY COMPILER).",
    )
    parser.add_argument("--dry-run", action="store_true", help="print the command plan without starting a check")
    parser.add_argument("checks", nargs="*", metavar="CHECK", help=", ".join(CHECKS))
    flags = arguments[:arguments.index("--")] if "--" in arguments else arguments
    extra = arguments[len(flags) + 1:]
    options = parser.parse_args(flags)
    if not options.checks:
        parser.print_help()
        return 0
    for name in options.checks:
        if name not in CHECKS:
            parser.error(f"unknown check: {name}")
    package_checks = set(options.checks) & {"npm-package", "npm-types"}
    if len(package_checks) == 2:
        parser.error("choose npm-package and npm-types in separate requests")
    needed = 2 if "npm-types" in package_checks else len(package_checks)
    if len(extra) != needed:
        parser.error("expected the arguments shown in the package usage above" if needed else "unexpected arguments after --")

    plan = plan_checks(options.checks, extra)
    if options.dry_run:
        for command in plan.values():
            print(shlex.join(command))
        return 0
    try:
        return run_plan(plan, VerificationQueue(QUEUE_DIRECTORY))
    except DuplicateRequest:
        report("the same checks are already running or queued in this worktree")
        return 75
    except (OSError, RuntimeError, subprocess.SubprocessError) as error:
        report(str(error))
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
