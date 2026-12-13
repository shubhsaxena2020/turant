import os,json,base64,urllib.request
key=os.environ['NINEROUTER_API_KEY']
S=" Flat vector illustration, rich saturated colours, soft gradients, clean shapes, smooth edges, polished mobile-app marketing art style, absolutely no text, no letters, no logos, no brand names."
P={
'hero':("Flat vector hero illustration on a deep purple-indigo background: a large modern smartphone in the centre with a glowing teal sound-wave (voice waveform) on its screen and a shield with a white rupee symbol floating in front of it, orbiting glowing rings, a coral warning triangle speech bubble and a small chat bubble with a microphone icon on either side, subtle sparkles. Composition leaves the left third darker and calmer.",'1536x1024'),
'p1':("Flat vector illustration card: an elderly Indian woman with grey hair in a bun and glasses, in a saree, looking shocked at her smartphone which shows a red alert, small red exclamation marks around, warm orange-blue background, bust portrait, centered.",'1024x1024'),
'p2':("Flat vector illustration card: an Indian shopkeeper with a moustache standing at a small shop counter, with a printed UPI QR-code style square sign (abstract pattern only) beside him, worried look at his phone, shelves with jars behind him, warm coral-orange background, bust portrait, centered.",'1024x1024'),
'p3':("Flat vector illustration card: a young Indian college student with a backpack and headphones looking at his phone in surprise, a small floating rupee coin flying away from the phone, green-teal background, bust portrait, centered.",'1024x1024'),
'p4':("Flat vector illustration card: a young Indian woman sitting beside her elderly father at a table helping him with a smartphone, both looking at the phone, caring expression, soft violet-blue background, bust portrait, centered.",'1024x1024'),
'road':("Flat vector landscape illustration: a winding purple road going up from bottom-left through green and purple hills to a golden shield at a sunrise on the horizon at top-right, with four round map pins along the road, small clouds, a small paper plane and sparkles, teal and violet palette, wide panoramic, no text.",'1536x1024'),
}
for k,(p,sz) in P.items():
    out=f'img/{k}.png'
    if os.path.exists(out): continue
    for t in range(2):
        try:
            r=urllib.request.Request('http://127.0.0.1:20128/v1/images/generations',json.dumps({'model':'cx/gpt-image-2.5','prompt':p+S,'size':sz}).encode(),{'Content-Type':'application/json','Authorization':'Bearer '+key})
            d=json.load(urllib.request.urlopen(r,timeout=300))['data'][0]
            if 'b64_json' in d: open(out,'wb').write(base64.b64decode(d['b64_json']))
            else: open(out,'wb').write(urllib.request.urlopen(d['url']).read())
            print(k,'ok',flush=True);break
        except Exception as e: print(k,'fail',str(e)[:150],flush=True)
