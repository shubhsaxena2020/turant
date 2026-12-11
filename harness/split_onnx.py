"""Compatibility entry point for the speech-model packaging helper."""
from pathlib import Path
import runpy

runpy.run_path(str(Path(__file__).resolve().parents[1] / "prototype/scripts/split_onnx.py"), run_name="__main__")
