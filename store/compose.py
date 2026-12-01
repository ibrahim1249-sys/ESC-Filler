from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H=1320,2868
F='/home/claude/fonts/b.ttf'
items=[('raw_item','Photo it. Tap what\'s wrong.','The write-up drafts itself.'),
       ('raw_home','Every site on today\'s trip','Rain alerts tell you which need a post-storm check.'),
       ('raw_prev','Last week\'s problems come back','Until they\'re fixed, with before and after photos.'),
       ('raw_checklist','Your city\'s rules, built in','Calgary, Edmonton, BC and every province.'),
       ('raw_finish','Reports sent from the truck','Word reports and an Excel log, ready to email.'),
       ('raw_team','Your whole team, in sync','Shared sites and deficiencies. Works offline.')]
def wrap(d,t,f,w):
    words=t.split(); lines=[]; cur=''
    for x in words:
        if d.textlength((cur+' '+x).strip(),font=f)<=w: cur=(cur+' '+x).strip()
        else: lines.append(cur); cur=x
    lines.append(cur); return lines
for i,(raw,head,sub) in enumerate(items,1):
    c=Image.new('RGB',(W,H),'#4F8A12'); d=ImageDraw.Draw(c)
    fh=ImageFont.truetype(F,112); y=150
    for ln in wrap(d,head,fh,W-160): d.text(((W-d.textlength(ln,font=fh))/2,y),ln,font=fh,fill='white'); y+=126
    fs=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',50)
    for ln in wrap(d,sub,fs,W-200): d.text(((W-d.textlength(ln,font=fs))/2,y+20),ln,font=fs,fill='#E3EFD2'); y+=66
    shot=Image.open(raw+'.png').convert('RGB'); sw=1040; sh=int(shot.height*sw/shot.width); shot=shot.resize((sw,sh),Image.LANCZOS)
    top=y+90; frame=28
    phone=Image.new('RGB',(sw+2*frame,sh+2*frame),'#1C2623')
    m=Image.new('L',phone.size,0); ImageDraw.Draw(m).rounded_rectangle([0,0,*phone.size],radius=110,fill=255)
    sm=Image.new('L',(sw,sh),0); ImageDraw.Draw(sm).rounded_rectangle([0,0,sw,sh],radius=86,fill=255)
    phone.paste(shot,(frame,frame),sm)
    sh_=Image.new('L',(W,H),0); ImageDraw.Draw(sh_).rounded_rectangle([(W-phone.width)//2+10,top+30,(W+phone.width)//2+10,top+phone.height+30],radius=110,fill=90)
    sh_=sh_.filter(ImageFilter.GaussianBlur(30)); c.paste(Image.new('RGB',(W,H),'#2A4A0A'),(0,0),sh_)
    c.paste(phone,((W-phone.width)//2,top),m)
    c.save(f'appstore_{i}.png')
print('ok')
