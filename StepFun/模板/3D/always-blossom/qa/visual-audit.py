"""Black-box check of an Always Blossom page. Requires Playwright and Pillow."""
from pathlib import Path
import argparse, hashlib, json, os, sys
from io import BytesIO
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("page",help="Local HTML path or localhost URL")
parser.add_argument("--baseline",type=Path,default=Path(__file__).parent/"reference")
parser.add_argument("--out",type=Path,default=Path.cwd()/"audit-result")
parser.add_argument("--chrome",default=os.environ.get("CHROME_PATH"))
parser.add_argument("--viewport",choices=("both","desktop","mobile"),default="both")
parser.add_argument("--capture",action="store_true",help=argparse.SUPPRESS)
args=parser.parse_args()
if args.out.resolve()==args.baseline.resolve():
    parser.error("Choose an output folder separate from the reference")
url=args.page if args.page.startswith(("http://","https://","file:")) else Path(args.page).resolve().as_uri()
args.out.mkdir(parents=True,exist_ok=True)
for old_result in ("error.txt","report.json"):
    (args.out/old_result).unlink(missing_ok=True)
records={}
environment={}
clock="""(() => {
  let id=0, now=0, seed=4271;
  const queue=new Map();
  Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  window.requestAnimationFrame=fn=>{const key=++id;queue.set(key,fn);return key};
  window.cancelAnimationFrame=key=>queue.delete(key);
  window.advanceTestFrames=async n=>{
    for(let i=0;i<n;i++){now+=40;const batch=[...queue.entries()];
      for(const [key,fn] of batch)if(queue.delete(key))fn(now);
      await new Promise(r=>setTimeout(r,2));
    }
  };
})()"""

def compare_bytes(raw, name):
    folder=args.out/tag
    folder.mkdir(exist_ok=True)
    (folder/name).write_bytes(raw)
    if args.capture: return
    with Image.open(BytesIO(raw)) as now, Image.open(args.baseline/tag/name) as wanted:
        assert now.size==wanted.size,(tag,name,now.size,wanted.size)
        diff=ImageChops.difference(now.convert("RGB"),wanted.convert("RGB"))
    channels=diff.split()
    mask=ImageChops.lighter(channels[0],ImageChops.lighter(channels[1],channels[2]))
    changed=sum(mask.histogram()[1:]); total=mask.width*mask.height
    records[tag+"/"+name]={"differentPixels":changed,"totalPixels":total,"exact":changed==0}
    difference_path=folder/("diff-"+name)
    if changed: diff.point(lambda v:min(255,v*5)).save(difference_path)
    else: difference_path.unlink(missing_ok=True)

def run(page):
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script(clock)
    page.goto(url,wait_until="load")
    advance=lambda n:page.evaluate("n=>advanceTestFrames(n)",n)
    def click(name):
        b=page.get_by_role("button",name=name,exact=name!="Enter the atelier").first
        b.wait_for(state="attached",timeout=8000)
        b.evaluate("b=>b.click()")
        page.wait_for_timeout(65)
    def snap(name):
        page.evaluate("()=>document.fonts.ready")
        compare_bytes(page.screenshot(animations="disabled"),name+".png")
    def phase(text):
        return page.get_by_text(text,exact=True).first.is_visible()
    page.locator("h1 img").first.wait_for(state="attached")
    page.wait_for_timeout(650)
    advance(60);snap("01-cover")
    click("Enter the atelier")
    page.get_by_role("button",name="Add Tulip to receipt").wait_for(state="attached")
    advance(25);snap("02-flower-bar")
    click("Add Tulip to receipt")
    assert phase("1 / 8 stems"), "Single-stem addition"
    click("My stems");click("Remove stem 1")
    assert phase("0 / 8 stems"), "Single-stem removal"
    click("Sets")
    page.get_by_role("button",name="Blush Note").first.evaluate("b=>b.click()")
    page.wait_for_timeout(250)
    assert phase("Printing your stems…"),"Automatic print"
    advance(64)
    assert phase("04 / 08"),"Fourth printed line"
    snap("03-four-lines")
    for _ in range(270):
        if phase("Hand-tying your bouquet…"):break
        advance(1)
    assert phase("Hand-tying your bouquet…"),"Bouquet phase"
    for frames,name in [(30,"04-stems-in-flight"),(110,"05-film-at-back"),(43,"06-film-crossing"),(134,"07-twine-bow")]:
        advance(frames);snap(name)
    advance(75)
    assert page.get_by_text("Ready for you",exact=True).count()==1,"Final heading"
    snap("08-finished")
    with page.expect_download(timeout=10000) as download: click("Save bouquet")
    compare_bytes(Path(download.value.path()).read_bytes(),"09-export.png")
    canvas=page.locator("canvas:visible").last
    box=canvas.bounding_box()
    x=box["x"]+box["width"]*.5;y=box["y"]+box["height"]*.55
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+80,y+10,steps=8);page.mouse.up()
    advance(22);snap("10-rotated")
    with Image.open(args.out/tag/"08-finished.png") as before,Image.open(args.out/tag/"10-rotated.png") as after:
        rect=(int(x-60),int(y-100),int(x+60),int(y+30))
        area=ImageChops.difference(before.convert("RGB").crop(rect),after.convert("RGB").crop(rect))
        assert area.getbbox(),"Rotation produced no visible change"
    click("Choose new flowers")
    assert phase("0 / 8 stems") and not errors,(tag,errors)

try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.chrome,args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--force-color-profile=srgb"])
        environment["browserVersion"]=browser.version
        for tag,w,h in [("desktop",1366,840),("mobile",393,800)]:
            if args.viewport not in ("both",tag):continue
            page=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=1,has_touch=tag=="mobile",locale="en-US",timezone_id="UTC")
            if url.startswith("file:"):page.context.set_offline(True)
            run(page);page.context.close()
            print(tag,"flow passed",flush=True)
        browser.close()
except Exception as exc:
    (args.out/"error.txt").write_text(str(exc),encoding="utf-8")
    raise
report={"environment":environment,"flow":"passed","images":records}
if not args.capture: report["allImagesExact"]=all(row["exact"] for row in records.values())
(args.out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
if not args.capture:
    print("Exact frames:",sum(x["exact"] for x in records.values()),"/",len(records),flush=True)
    sys.exit(0 if report["allImagesExact"] else 1)
