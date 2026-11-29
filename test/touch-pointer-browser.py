"""Optional Chromium regression: python -m pip install playwright (if needed).
Run python test/touch-pointer-browser.py with an available Chromium binary.
Tests real browser PointerEvents against the exact source handler in an isolated
DOM fixture; does not launch the full game or require WebGL/network access.
"""
from pathlib import Path
import json
import os
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
source = (root / "js/brawl/main.js").read_text()
source = source[source.index("function bindTouch(){"):source.index("\nbindTouch();")]
html = """<style>*{touch-action:none}body{margin:0}
#stick-zone{position:absolute;left:0;top:0;width:300px;height:300px}
#stick-base{position:absolute;left:100px;top:100px;width:100px;height:100px}
#look-zone{position:absolute;left:300px;top:0;width:300px;height:300px}
#b-attack{position:absolute;left:0;top:320px;width:200px;height:100px}
</style><div id="stick-zone"><div id="stick-base"><div id="stick-knob"></div></div></div>
<div id="look-zone"></div>""" + "".join(
    f'<button id="b-{x}">{x}</button>'
    for x in "attack block kick grab throw jump rage drink dash shock smite".split()
)

with sync_playwright() as p:
    binary = os.environ.get("CHROMIUM_PATH") or shutil.which("chromium")
    browser = p.chromium.launch(**({"executable_path": binary} if binary else {}))
    page = browser.new_page(viewport={"width": 650, "height": 500}, has_touch=True, is_mobile=True)
    page.set_content('<meta name="viewport" content="width=device-width, initial-scale=1">' + html)
    page.add_script_tag(content=
        'const $=id=>document.getElementById(id),audio={unlock(){}},'
        'toApp=(x,y)=>({x,y}),input={mx:0,my:0,sprint:false},stick={x:0,y:0};'
        + source + '\nbindTouch(); window.readState=()=>({input:{...input},stick:{...stick}});')
    cdp = page.context.new_cdp_session(page)
    def touch(kind, points):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [
            {"x": x, "y": y, "id": ident} for ident, x, y in points]})
        page.wait_for_timeout(40)
    def state():
        return page.evaluate("readState()")
    def moving():
        return abs(state()["stick"]["x"] - 1) < 1e-6
    def reset():
        return state()["stick"]["x"] == 0 and not state()["input"]["sprint"]
    results = {}
    touch("touchStart", [(1, 250, 150)])
    results["joystick moves"] = moving()
    touch("touchStart", [(1, 250, 150), (2, 150, 150)])
    results["second touch ignored"] = moving()
    touch("touchMove", [(1, 240, 150), (2, 140, 150)])
    results["owner movement retained"] = moving()
    touch("touchEnd", [])
    results["owner release resets"] = reset()
    touch("touchStart", [(7, 250, 150)])
    page.evaluate("""document.getElementById('stick-zone').addEventListener('pointermove',
      e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)},
      {once:true})""")
    touch("touchMove", [(7, 240, 150)])
    touch("touchMove", [(7, 230, 150)])
    results["capture loss clears movement"] = reset()
    touch("touchEnd", [])
    touch("touchStart", [(3, 350, 100)])
    touch("touchStart", [(3, 350, 100), (4, 450, 100)])
    touch("touchMove", [(3, 380, 100), (4, 460, 100)])
    results["camera retains first pointer"] = state()["input"]["mx"] == 30
    touch("touchCancel", [])
    prev = state()["input"]["mx"]
    touch("touchStart", [(5, 350, 100)])
    touch("touchMove", [(5, 370, 100)])
    results["camera reacquires after cancel"] = state()["input"]["mx"] == prev + 20
    touch("touchEnd", [])
    print(json.dumps({"chromium": browser.version, "results": results}, indent=2))
    browser.close()
    assert all(results.values()), results
