"""Create the Decky sideload ZIP. Run build-preview.py before packaging."""
import json
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent
version = json.loads((root / "package.json").read_text())["version"]
archive = root / f"Prism-Decky-{version}.zip"
files = ["README.md", "LICENSE", "PRISM-ASSET-LICENSE.txt", "STORE-SUBMISSION.md", "build-preview.py", "package-preview.py", "dist/index.js",
         "main.py", "tests/test_background.py", "package.json", "plugin.json", "rollup.config.js", "src/index.js",
         "tests/test_bridge.py", "tests/test_frontend.mjs", "tsconfig.json"]
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as output:
    for name in files:
        output.write(root / name, f"Prism Decky/{name}")
with zipfile.ZipFile(archive) as output:
    assert output.testzip() is None
print(archive.name)
