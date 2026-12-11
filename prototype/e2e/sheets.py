"""Verify paired captures and lay them out in journey order."""
from PIL import Image, ImageDraw, ImageFont
from journey import REVIEW

STATES = [
    "welcome","report","offline","language","listen","transcribing","question","confirm","mic-error","typed",
    "check","edit","keypad","bank-choices","done","document","chat","chat-thinking",
    "chat-reply","call","call-conversation","signin","signup","validation","profile","home",
    "cases","case","missing-case","404",
]
folder=REVIEW/"shots-4b"
for size,cols in [("390x844",6),("1440x900",3)]:
    actual={p.stem[len(size)+1:] for p in folder.glob(size+"-*.png")}
    assert actual==set(STATES), (size,set(STATES)-actual,actual-set(STATES))
    w,h=map(int,size.split("x"))
    thumb=210 if w<500 else 360
    height=round(h*thumb/w)
    rows=(len(STATES)+cols-1)//cols
    sheet=Image.new("RGB",(cols*(thumb+16)+16,rows*(height+42)+64),"#241e29")
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype("arial.ttf",15)
    draw.text((16,15),f"Turant  /  Round 4b     {w} × {h}",fill="#f0d7ff",font=ImageFont.truetype("arial.ttf",22))
    for i,name in enumerate(STATES):
        x=16+(i%cols)*(thumb+16)
        y=54+(i//cols)*(height+42)
        with Image.open(folder/f"{size}-{name}.png") as im:
            assert im.size==(w,h),(name,im.size)
            sheet.paste(im.resize((thumb,height),Image.Resampling.LANCZOS),(x,y))
        draw.text((x,y+height+4),name.replace("-"," ").capitalize(),fill="#ffffeb",font=font)
    sheet.save(folder/f"{size}-contact.jpg",quality=91)
    print(f"{size}: {len(STATES)} verified captures",flush=True)
