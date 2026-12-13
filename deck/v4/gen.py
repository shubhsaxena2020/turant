import os,sys,json,base64,urllib.request
key=os.environ['NINEROUTER_API_KEY']
P={
'g1':"Photorealistic photo, warm evening lamp light, an older Indian woman in a cotton saree sitting on a sofa at home, looking worried at her smartphone, soft shallow depth of field, cinematic, no text, no logos",
'g2':"Photorealistic close-up of a hand holding a smartphone showing a generic red alert notification screen with abstract blurred shapes, no readable text, no logos, warm dim room light, shallow depth of field",
'g3':"Photorealistic photo of an Indian man in his 30s speaking into a smartphone, relieved calm expression, warm golden evening light, home interior, shallow depth of field, no text, no logos",
'g4':"Photorealistic photo of a laptop on a wooden table with a blurred web form on screen, a hand resting on the trackpad, warm evening light, shallow depth of field, no readable text, no logos",
'g5':"Photorealistic moody photo of an old cream corded landline telephone on a wooden table, dim warm light, dark brown background, cinematic, no text",
'g6':"Abstract warm voice sound waves, glowing orange and amber light trails flowing across a dark espresso brown background, cinematic, no text",
'g7':"Photorealistic photo of a calm Indian family at a dining table in the evening, a young woman helping an elderly grandfather with a smartphone, warm lamp light, no text, no logos",
'g8':"Photorealistic Indian city street at dusk, crowds of people with glowing phone screens, warm lights, bokeh, cinematic, no readable signs or logos",
}
for k,p in P.items():
    out=f'img/{k}.png'
    if os.path.exists(out): continue
    for t in range(2):
        try:
            r=urllib.request.Request('http://127.0.0.1:20128/v1/images/generations',json.dumps({'model':'cx/gpt-image-2.5','prompt':p,'size':'1536x1024'}).encode(),{'Content-Type':'application/json','Authorization':'Bearer '+key})
            d=json.load(urllib.request.urlopen(r,timeout=300))['data'][0]
            if 'b64_json' in d: open(out,'wb').write(base64.b64decode(d['b64_json']))
            else: open(out,'wb').write(urllib.request.urlopen(d['url']).read())
            print(k,'ok',flush=True);break
        except Exception as e: print(k,'fail',str(e)[:150],flush=True)
