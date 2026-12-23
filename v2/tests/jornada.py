"""Testes da jornada usando dados de uma sessão descartável."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parents[1]/'Ronin-do-Veu.html').as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
 errors=[]
 for size in [(1280,720),(390,844),(844,390)]:
  p=b.new_page(viewport=dict(zip(['width','height'],size)),has_touch=True,is_mobile=True)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url);p.wait_for_function('V2.ready()')
  ev=p.evaluate
  ev("window.__manual=true;V2.step();window.S=V2.scenes;window.j=V2.save.journey")
  def tap(x,y,steps=1,full=False):
   pos=ev("""([x,y,f])=>{const {CW,CH,OX}=V2.layout(),r=document.querySelector('canvas').getBoundingClientRect(),[cx,cy]=f?[x+OX,y]:V2.toCanvas(x,y);return [r.x+cx*r.width/CW,r.y+cy*r.height/CH]}""",[x,y,full])
   p.touchscreen.tap(*pos)
   ev('V2.step('+str(steps)+')')
  layout=ev('V2.layout()')
  p.locator('[data-id=town]').tap();ev('V2.step()')
  assert ev('V2.scene===S.village')
  tap(300,215,36)
  assert ev('V2.scene===S.lodge&&S.lodge.tab===0')
  tap(519,306)
  assert ev('j.builds.ren.tree.includes(0)')
  tap(45,20)
  if layout['PORT']: tap(400,287,75)  # em pé, a placa na borda leva ao destino que ficou fora da vista
  else: tap(530,221,75)
  assert ev('V2.scene===S.lodge&&S.lodge.tab===1')
  tap(532,310)
  assert ev('j.builds.ren.wear[0]===0')
  ev('V2.save.gold=200;V2.save.xp.ren=2470')
  tap(344,146);tap(532,310)
  assert ev('j.builds.ren.wear[1]===5&&V2.save.gold===100')
  tap(138,19);tap(244,148);tap(524,306);tap(244,214);tap(524,306)
  assert ev('j.builds.ren.tree.join()==="0,3,6"')
  tap(244,90);tap(524,306)
  assert ev('j.builds.ren.tree.length===3')
  tap(43,22)
  ev("""()=>{const v=S.village;
   v.interact('seal0');v.interact('east');v.interact('secret0');if(v.region!==1)throw Error('seal');
   v.interact('seal1');v.interact('secret0');if(v.region!==3)throw Error('garden');
   v.interact('treasure0');v.interact('treasure0');v.interact('return0');v.interact('east');v.interact('secret1');
   if(v.region!==4)throw Error('cave');v.interact('treasure1');v.interact('return1');V2.step();
  }""")
  assert ev('V2.save.gold===350&&j.bag.includes(11)&&j.bag.includes(7)&&j.visits.length===2')
  row=(350,101) if layout['PORT'] else (550,90)  # botão de resgate da 1ª linha (em pé a lista é estreita)
  tap(569,22);tap(*row);tap(*row)
  assert ev('V2.save.gold===390')
  ev("V2.start(0);V2.step();")
  assert ev('V2.game.hero.maxHp===176&&V2.game.hero.power()>1.48')
  ev("""()=>{const ids=Object.keys(V2.ETYPES).filter(k=>V2.ETYPES[k].boss);
    for(const key of ids){
      V2.start(99);const g=V2.game,e=new V2.Enemy(key,340);g.waveDelay=9999;g.hero.inv=5000;
      e.spawnT=0;e.hp=e.maxHp*.5;g.enemies.push(e);g.bossRef=e;V2.step(45);if(e.form!==2)throw Error(key);
      e.hp=e.maxHp*.2;V2.step(105);if(e.form!==3)throw Error(key);
      e.credit=g.hero;e.die();
    }
    if(j.bosses.length!==10)throw Error('boss count');
  }""")
  ev('S.lodge.open(2);V2.step();Object.assign(j.daily.counts,{kills:9,casts:9,phase:2,coins:30,combo:20,tag:4,boss:1,dodge:7,hits:30})')
  tap(*row);tap(*row)
  assert ev('j.daily.paid.length===1')
  ev('j.daily.day--;V2.step()')
  assert ev('j.daily.paid.length===0')
  p.reload();p.wait_for_function('V2.ready()')
  assert ev('V2.save.journey.builds.ren.wear[1]===5&&V2.save.journey.secrets.length===2')
  p.close()
  print('OK',size)
 assert not errors,errors
