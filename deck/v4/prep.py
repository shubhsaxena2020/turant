from PIL import Image
import numpy as np, glob, os
W,H=1920,1080
def ov(name,fn):
    a=np.zeros((H,W,4),np.uint8); a[...,0]=0x37;a[...,1]=0x25;a[...,2]=0x1D
    x=np.linspace(0,1,W)[None,:].repeat(H,0); y=np.linspace(0,1,H)[:,None].repeat(W,1)
    a[...,3]=(np.clip(fn(x,y),0,1)*255).astype(np.uint8)
    Image.fromarray(a).save('img/'+name)
ov('ov_left.png',lambda x,y:0.9*np.clip(1-(x-0.3)/0.42,0,1)**1.1)
ov('ov_bottom.png',lambda x,y:0.9*np.clip((y-0.5)/0.45,0,1)**1.1)
ov('ov_flat.png',lambda x,y:0.3+0*x)
ov('ov_right.png',lambda x,y:0.93*np.clip(1-(0.65-x)/0.45,0,1)**1.2)
for f in glob.glob('img/g*.png'):
    im=Image.open(f).convert('RGB'); w,h=im.size
    if f.endswith('g6.png'): hh=int(h*.80); ww=int(hh*16/9); im=im.crop(((w-ww)//2,int(h*.1),(w-ww)//2+ww,int(h*.1)+hh)); w,h=im.size
    nh=int(w*9/16); t=(h-nh)//2
    im.crop((0,t,w,t+nh)).resize((W,H)).save('img/c_'+os.path.basename(f)[:-4]+'.jpg',quality=88)

st=Image.open(r'../v2/mockups-android/android-styll.jpg') if False else Image.open(r'../v2/mockups-android/android-still-lifes.jpg').convert('RGB')
q={'s_phone':(0,0),'s_card':(627,0),'s_hand':(0,627),'s_env':(627,627)}
for k,(x,y) in q.items():
    t=st.crop((x,y,x+627,y+627)); w=627; nh=int(w*9/16); top=(627-nh)//2
    t.crop((0,top,w,top+nh)).resize((W,H),Image.LANCZOS).save('img/c_'+k+'.jpg',quality=90)
