"""Execute após offline.py. Requer Playwright para Python e Chromium."""
import base64, json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'sprites'
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page()
    p.goto((root/'Ronin-do-Veu.html').as_uri())
    p.wait_for_function('V2.ready()')
    p.evaluate('window.__manual=true')
    info=p.evaluate("""()=>{const {W,H,X,Y,states}=V2.poses;return {width:W,height:H,pivot:[X,Y],rows:states,columns:8,heroes:V2.HEROES.map(d=>d.key)}}""")
    (out/'layout.json').write_text(json.dumps(info,indent=2))
    for lv in [1,3,10,20]:
      folder=out/('nv'+str(lv)) if lv>1 else out
      folder.mkdir(exist_ok=True)
      for key in info['heroes']:
        data=p.evaluate("""([key,lv])=>{
          const {W,H,states,make}=V2.poses,d=V2.HEROES.find(h=>h.key===key);
          const c=document.createElement('canvas');c.width=W*8;c.height=H*states.length;
          const g=c.getContext('2d'),bad=[];
          states.forEach((s,i)=>{for(let j=0;j<8;j++)g.drawImage(make(d,s,j,lv),j*W,i*H)});
          const a=g.getImageData(0,0,c.width,c.height).data;
          for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
            if((x%W===0||x%W===W-1||y%H===0||y%H===H-1)&&a[4*(x+y*c.width)+3])bad.push([states[Math.floor(y/H)],Math.floor(x/W),x%W,y%H]);
          }
          return [c.toDataURL(),bad.slice(0,3)];
        }""",[key,lv])
        if data[1]:print(key,lv,data[1],flush=True)
        (folder/(key+'.png')).write_bytes(base64.b64decode(data[0].split(',')[1]))
    # folhas dos golpes: uma por elemento, 7 formas (linhas) × 8 quadros
    (out/'golpes').mkdir(exist_ok=True)
    for el in p.evaluate('Object.keys(RoninGolpes.EL)'):
        url=p.evaluate("""el=>{const G=RoninGolpes,c=document.createElement('canvas');c.width=8*128;c.height=G.SHAPES.length*112;const g=c.getContext('2d');
          G.SHAPES.forEach((s,r)=>{for(let f=0;f<8;f++){const k=G.make(el,s,f,44,40,2);g.drawImage(k,f*128+64-k.ox,r*112+56-k.oy);}});return c.toDataURL()}""",el)
        (out/'golpes'/(el+'.png')).write_bytes(base64.b64decode(url.split(',')[1]))
    b.close()
