from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from journey import REVIEW
for size,cols in [('390x844',6),('1440x900',3)]:
    paths=sorted((REVIEW/'shots').glob(size+'-*.png'))
    w,h=map(int,size.split('x'))
    thumb=210 if w<500 else 360
    height=round(h*thumb/w)
    rows=(len(paths)+cols-1)//cols
    sheet=Image.new('RGB',(cols*(thumb+16)+16,rows*(height+42)+16),'#241e29')
    draw=ImageDraw.Draw(sheet)
    for i,path in enumerate(paths):
        x=16+(i%cols)*(thumb+16);y=16+(i//cols)*(height+42)
        with Image.open(path) as im:
            assert im.size==(w,h)
            sheet.paste(im.resize((thumb,height),Image.Resampling.LANCZOS),(x,y))
        draw.text((x,y+height+4),path.stem[len(size)+1:],fill='#ffffeb',font=ImageFont.truetype('arial.ttf',15))
    sheet.save(REVIEW/f'{size}-contact.jpg',quality=91)
