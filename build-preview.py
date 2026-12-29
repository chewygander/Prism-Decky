"""Build the dependency-free preview bundle; npm run build uses the official Decky preset instead."""
from pathlib import Path
root = Path(__file__).parent
source = (root / "src/index.js").read_text()
source = "\n".join(line for line in source.splitlines() if not line.startswith("import "))
bridge = """// Preview adapter for the Decky Loader API v2, based on the public @decky/api 1.1.3 connection contract.
// Source: https://github.com/SteamDeckHomebrew/loader-api/tree/v1.1.3
const React = SP_REACT;
const {useState,useEffect,useRef} = React;
const {ButtonItem,DialogButton,PanelSection,PanelSectionRow,TextField,Focusable,SliderField} = DFL;
const connector = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit;
if (!connector) throw new Error("Decky API unavailable");
let loader;
try { loader = connector.connect(2, "Prism Decky"); }
catch { loader = connector.connect(1, "Prism Decky"); }
const callable = loader.callable;
const useQuickAccessVisible = loader.useQuickAccessVisible;
const definePlugin = factory => (...args) => factory(...args);
"""
(root / "dist").mkdir(exist_ok=True)
(root / "dist/index.js").write_text(bridge + source + "\n")
