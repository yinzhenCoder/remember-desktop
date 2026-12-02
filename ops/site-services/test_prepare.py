import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("prepare", Path(__file__).with_name("prepare.py"))
prepare = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prepare)


class PreparationTests(unittest.TestCase):
    def setUp(self):
        cache = Path(__file__).resolve().parents[2] / ".cache" / "service-tests"
        cache.mkdir(parents=True, exist_ok=True)
        self.temp = tempfile.TemporaryDirectory(dir=cache)
        self.root = Path(self.temp.name)
        self.original = prepare.ROOT
        prepare.ROOT = self.root
        sites = Path(__file__).with_name("sites.json").read_text(encoding="utf-8")
        (self.root / "sites.json").write_text(sites, encoding="utf-8")

    def tearDown(self):
        prepare.ROOT = self.original
        assert self.root.resolve().parent.name == "service-tests"
        self.temp.cleanup()

    def test_only_enabled_sites_have_separate_collectors(self):
        active = prepare.render()
        config = (self.root / "generated/site-services.conf").read_text(encoding="utf-8")
        snippets = json.loads((self.root / "generated/tracking-snippets.json").read_text(encoding="utf-8"))
        self.assertEqual(len(active), 15)
        self.assertNotIn("clash.msfpswlai.cn", snippets)
        for site in active:
            self.assertIn(site["collector"], config)
            self.assertIn(site["collector"], snippets[site["domain"]])

    def test_no_regeneration_of_credentials(self):
        with patch("builtins.input", return_value="owner@example.com"), contextlib.redirect_stdout(io.StringIO()):
            prepare.main()
            first = (self.root / ".env").read_bytes()
            prepare.main()
        self.assertEqual(first, (self.root / ".env").read_bytes())
        self.assertIn(b"AUTHOR_EMAIL=owner@example.com", first)
        self.assertNotIn(b"owner@example.com", (self.root / "generated/site-services.conf").read_bytes())

    def test_rejects_nginx_injection(self):
        sites = [{"domain": "example.com", "collector": "bad;example.com", "enabled": True}]
        (self.root / "sites.json").write_text(json.dumps(sites), encoding="utf-8")
        with self.assertRaises(ValueError):
            prepare.render()

    def test_rejects_duplicate_collectors(self):
        site = {"domain": "example.com", "collector": "stats.example.com", "enabled": True}
        (self.root / "sites.json").write_text(json.dumps([site, site]), encoding="utf-8")
        with self.assertRaises(ValueError):
            prepare.render()


if __name__ == "__main__":
    unittest.main()
