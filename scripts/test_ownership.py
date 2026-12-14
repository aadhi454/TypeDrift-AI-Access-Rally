import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

CHECKER = Path(__file__).with_name("check_ownership.py").resolve()


class OwnershipTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.git("init", "-q")
        for directory in ["game", "platform"]:
            (self.root / directory).mkdir()
            (self.root / directory / "file").write_text(directory)
        self.git("add", ".")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                 "commit", "-qm", "fixture")

    def git(self, *args):
        subprocess.run(["git", *args], cwd=self.root, check=True)

    def check(self, expected, *revision):
        result = subprocess.run([sys.executable, CHECKER, "B", *(revision or ("HEAD",))],
                                cwd=self.root, capture_output=True)
        self.assertEqual(result.returncode, expected, result.stderr)
        if expected:
            self.assertIn(b"Developer C owns", result.stdout)

    def test_allowed(self):
        (self.root / "game/new").touch()
        self.check(0)

    def test_added(self):
        (self.root / "platform/new").touch()
        self.check(1)

    def test_modified(self):
        (self.root / "platform/file").write_text("changed")
        self.check(1)

    def test_deleted(self):
        self.git("rm", "-q", "platform/file")
        self.check(1)

    def test_renamed_in(self):
        self.git("mv", "platform/file", "game/moved")
        self.check(1)

    def test_renamed_out(self):
        self.git("mv", "game/file", "platform/moved")
        self.check(1)

    def test_committed_pr_rename(self):
        self.git("mv", "platform/file", "game/moved")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                 "commit", "-qm", "move")
        self.check(1, "HEAD^", "--head", "HEAD")
