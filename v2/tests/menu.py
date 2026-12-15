"""Navegação por toque no HTML offline, em perfis descartáveis."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parents[1]/'Ronin-do-Veu.html').as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
 for device in ('iPhone 13','Pixel 7','Desktop'):
  for landscape in ([True] if device=='Desktop' else [False,True]):
   mobile=device!='Desktop'
   opts=dict(pw.devices[device]) if mobile else dict(viewport=dict(width=1280,height=720))
   if mobile and landscape:
    v=opts['viewport'];opts['viewport']=dict(width=v['height'],height=v['width'])
   errors=[]
   p=b.new_page(**opts);p.set_default_timeout(4000)
   p.on('pageerror',lambda e:errors.append(str(e)[:150]))
   p.goto(url);p.wait_for_function('V2.ready()')
   ev=p.evaluate
   ev('window.__manual=true;window.S=V2.scenes;V2.step(2)')
   def hit(k):
    el=p.locator('[data-id='+k+']')
    el.tap() if mobile else el.click()
    ev('V2.step()')
   def tap(x,y,absolute=False):
    pos=ev("""([x,y,a])=>{let {CW,CH}=V2.layout(),r=document.querySelector('#cv').getBoundingClientRect(),[cx,cy]=a?[x,y]:V2.toCanvas(x,y);return [r.x+cx*r.width/CW,r.y+cy*r.height/CH]}""",[x,y,absolute])
    p.touchscreen.tap(*pos) if mobile else p.mouse.click(*pos)
    ev('V2.step()')
   print(device,opts['viewport'],flush=True)
   hit('mute');assert ev('V2.save.mute');hit('mute')
   for key in ['prefs','difficulty','sound','fx','back']:hit(key)
   assert ev('V2.save.mute&&V2.save.calm')
   if not mobile:
    p.locator('[data-id=play]').focus()
    for k in ['ArrowRight','Enter']:p.keyboard.press(k);ev('V2.step()')
    assert ev('V2.scene===S.mapScene')
    p.keyboard.press('Escape');ev('V2.step()')
   for key,scene in zip('map team evolve talent gear dojo town challenge medals daily arena play'.split(),'mapScene teamScene evolutionScene lodge lodge dojoScene village chalScene lodge lodge stageScene stageScene'.split()):
    hit(key)
    assert ev('V2.scene===S.'+scene),(key,errors)
    if scene=='lodge':assert ev('S.lodge.tab')==['talent','gear','daily','medals'].index(key)
    if scene=='stageScene':
     if mobile:
      btn=ev("V2.layout().TB.find(t=>t.a==='pause')")
      tap(btn['x'],btn['y'],True)
     else:p.keyboard.press('Escape');ev('V2.step()')
     assert ev('S.stageScene.paused')
     tap(320,199)
    elif key=='team':tap(568,330)
    else:tap(40,20,key=='map')
    assert ev('V2.scene===S.titleScene'),(key,'voltar',errors)
   p.reload();p.wait_for_function('V2.ready()')
   assert ev('V2.save.mute&&V2.save.calm')
   assert not errors,errors
   p.close()
 print('OK')
