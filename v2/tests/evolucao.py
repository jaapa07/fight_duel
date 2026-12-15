"""Valida a edição offline com perfil temporário."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
root=Path(__file__).resolve().parents[1]
url=(root/'Ronin-do-Veu.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    ctx=b.new_context(viewport={'width':1280,'height':720})
    errors=[]
    def page():
        p=ctx.new_page()
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.goto(url)
        p.wait_for_function('V2.ready()',timeout=6000)
        p.evaluate('window.__manual=true;V2.step(2)')
        return p
    p=page()
    ev=p.evaluate
    ev('V2.KP.down=true;V2.step();V2.KP.down=true;V2.step();V2.KP.ok=true;V2.step()')
    assert ev('V2.scene===V2.scenes.evolutionScene')
    ev('V2.KP.ok=true;V2.step(12)')
    assert ev('V2.scene.preview&&!V2.save.xp.ren')
    if os.getenv('PREVIEW'):p.screenshot(path='/tmp/evolution.png')
    ev('V2.start(0);V2.KP.tech=true;V2.step()')
    assert ev('V2.game.hero.techCd===0')
    ev("""()=>{for(let i=0;i<5;i++){const e=new V2.Enemy('ninja',260);e.credit=V2.game.hero;e.die();e.die()}V2.step()}""")
    assert ev('V2.game.hero.lv===3&&V2.save.xp.ren===100&&V2.save.xp.yuki===50')
    p.close();p=page();ev=p.evaluate
    assert ev('V2.save.xp.ren===100')
    ev('V2.start(0);V2.step();V2.KP.tech=true;V2.step()')
    assert ev('V2.game.hero.techCd===540')
    ev('V2.save.heroes=V2.HEROES.map(d=>d.key)')
    for key in ev('V2.save.heroes'):
        r=ev("""key=>{
           V2.save.team=[key];V2.save.xp[key]=2470;V2.start(99);
           const g=V2.game,h=g.hero;g.waveDelay=9999;h.x=330;h.hp-=30;h.sp=0;
           const e=new V2.Enemy('ninja',371);e.spawnT=0;e.hp=e.maxHp=5000;e.cd=9999;g.enemies.push(e);
           const before=h.hp;h.hurt(20,-1);
           if(h.hp!==before||h.ward)throw Error('ward');
           V2.KP.tech=true;V2.step();const cd=h.techCd;V2.step(115);
           return [h.lv,cd,e.maxHp-e.hp,h.hp-before];
        }""",key)
        print(key,r)
        assert r[:2]==[20,300] and (r[3]>=20 if key=='hana' else r[2]>0)
    assert not errors,errors
