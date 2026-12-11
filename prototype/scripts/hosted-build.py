"""Prepare self-hosted speech weights within the static host's per-file limit."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

app = Path(__file__).resolve().parents[1]
npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
subprocess.run([npm, "run", "models:fetch"], cwd=app, check=True)
large = [p for p in (app / "public/models").rglob("*.onnx") if p.stat().st_size > 100_000_000]
if large:
    with TemporaryDirectory(prefix="turant-onnx-") as tmp:
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet", "--target", tmp, "onnx==1.20.1"], check=True)
        for model in large:
            root = model.parent.parent
            subprocess.run([sys.executable, str(app / "scripts/split_onnx.py"), str(root),
                            str(model.relative_to(root))], env={**os.environ, "PYTHONPATH": tmp}, check=True)
if any(p.stat().st_size > 100_000_000 for p in (app / "public/models").rglob("*") if p.is_file()):
    raise RuntimeError("A speech asset exceeds the static host file limit")
subprocess.run([npm, "run", "build"], cwd=app, check=True)
