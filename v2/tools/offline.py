"""Gera uma edição de arquivo único sem dependências externas."""
import base64,json,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def uri(p,kind):
    return 'data:'+kind+';base64,'+base64.b64encode(p.read_bytes()).decode()
def embed(match):
    name=match[1]
    js=(root/name).read_text(encoding='utf8')
    if name=='src/game.js':
        audio={p.stem:uri(p,'audio/wav') for p in (root/'assets/sfx').glob('*.wav')}
        js='window.RONIN_AUDIO='+json.dumps(audio)+';\n'+re.sub(r"assets/[\w]+\.png",lambda m:uri(root/m[0],'image/png'),js)
    return '<script>'+js+'</script>'
html=re.sub(r'<script src="([^"]+)"></script>',embed,(root/'index.html').read_text(encoding='utf8'))
(root/'Ronin-do-Veu.html').write_text(html,encoding='utf8')
