from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=__import__('os').getenv('CHROME'))
 for size in [(390,844),(844,390)]:
  p=b.new_page(has_touch=True,is_mobile=True,viewport=dict(zip(['width','height'],size)))
  p.goto(Path(__file__).resolve().parents[1].joinpath('Ronin-do-Veu.html').resolve().as_uri());p.wait_for_function('V2.ready()');ev=p.evaluate
  ev("""()=>{window.__manual=true;V2.start(99);let g=V2.game;g.waveDelay=1e5;g.hero.x=200;
  for(let i=0;i<5;i++){let e=new V2.Enemy('ninja',239);e.spawnT=0;e.hp=1;g.enemies.push(e)}
  V2.KP.atk=true;V2.step(50)}""")
  print(size,ev('[V2.game.hero.lv,V2.game.kills,V2.save.xp.ren]'))
  assert ev('V2.game.hero.lv===3')
  pos=ev("""()=>{const {TB,CW,CH}=V2.layout(),b=TB.find(n=>n.a==='tech'),r=document.querySelector('canvas').getBoundingClientRect();return [r.x+b.x*r.width/CW,r.y+b.y*r.height/CH]}""")
  p.touchscreen.tap(*pos);ev('V2.step(8)')
  print(ev('V2.game.hero.techCd'))
  assert ev('V2.game.hero.techCd>0')
