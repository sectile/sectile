"""Exercise the local scheduler with temporary tickets and synthetic checks."""

from contextlib import ExitStack
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from verify import DuplicateRequest, VerificationQueue, plan_checks, resource_wait


class VerificationTest(unittest.TestCase):
    def test_shared_prerequisites_run_once(self):
        plan = plan_checks(["docs-references", "types", "docs-examples", "styles", "ui-tests", "build"], [])
        self.assertEqual(list(plan), ["copy", "ui-build", "docs-styles", "ui-tests", "docs-examples", "types", "build", "docs-references"])
        self.assertIn("--test-concurrency=1", plan["ui-tests"])

    def test_style_check_covers_the_library_and_documentation(self):
        self.assertEqual(list(plan_checks(["styles"], [])), ["ui-build", "docs-styles"])

    def test_reference_check_can_reuse_the_static_build(self):
        self.assertEqual(list(plan_checks(["docs-references"], [])), ["docs-references"])

    def test_queue_order_and_duplicate_worktree_request(self):
        with tempfile.TemporaryDirectory() as directory:
            queue = VerificationQueue(Path(directory))
            other = VerificationQueue(Path(directory))
            first = {"worktree": "first", "commands": [["check"]]}
            second = {"worktree": "second", "commands": [["check"]]}
            with ExitStack() as waiting:
                with queue.enqueue(first) as (first_ticket, _):
                    with self.assertRaises(DuplicateRequest):
                        with other.enqueue(first):
                            self.fail("A duplicate request acquired a ticket")
                    waiting_ticket, _ = waiting.enter_context(other.enqueue(second))
                    self.assertEqual(queue.position(first_ticket), 0)
                    self.assertEqual(queue.position(waiting_ticket), 1)
                self.assertEqual(other.position(waiting_ticket), 0)

    def test_abandoned_ticket_does_not_block_a_retry(self):
        with tempfile.TemporaryDirectory() as directory:
            queue = VerificationQueue(Path(directory))
            script = """
import os, sys
from pathlib import Path
from verify import VerificationQueue

with VerificationQueue(Path(sys.argv[1])).enqueue({'request': 'retry'}):
    os._exit(0)
"""
            subprocess.run([sys.executable, "-B", "-c", script, directory],
                           cwd=Path(__file__).parent, check=True, timeout=5)
            self.assertEqual(len(list(Path(directory).glob("*.job"))), 1)
            with queue.enqueue({"request": "retry"}) as (ticket, _):
                self.assertEqual(queue.position(ticket), 0)

    def test_either_resource_limit_can_delay_a_check(self):
        with patch("verify.os.cpu_count", return_value=8), \
                patch("verify.os.getloadavg", return_value=(7, 0, 0)) as load, \
                patch("verify.free_memory_percent", return_value=15) as memory:
            self.assertEqual(resource_wait()[0], "load")
            load.return_value = (4, 0, 0)
            self.assertEqual(resource_wait()[0], "memory")
            memory.return_value = 45
            self.assertIsNone(resource_wait()[0])


if __name__ == "__main__":
    unittest.main()
