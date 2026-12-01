from PIL import Image, ImageDraw, ImageFont
import sys
def icon(bg, fg, accent, out, S=1024):
    im = Image.new('RGB',(S,S),bg); d=ImageDraw.Draw(im)
    f = ImageFont.truetype('/home/claude/fonts/b.ttf', int(S*0.30))
    t='ESC'; w=d.textlength(t,font=f)
    d.text(((S-w)/2, S*0.20), t, font=f, fill=fg)
    # silt fence front view: posts, solid fabric, sediment piled against it
    top,bot=S*0.555,S*0.74
    for x in (0.25,0.50,0.75):
        d.rectangle([S*x-S*0.02,top-S*0.04,S*x+S*0.02,bot], fill=fg)
    d.rectangle([S*0.19,top,S*0.81,bot], fill=fg)
    d.chord([S*0.15,bot-S*0.07,S*0.85,bot+S*0.07],180,360, fill=accent)
    d.rectangle([S*0.12,bot-S*0.003,S*0.88,bot+S*0.03], fill=accent)
    return im
if __name__=='__main__':
    bg,fg,acc,name=sys.argv[1:5]
    im=icon(bg,fg,acc,name)
    for s in (512,192,180): im.resize((s,s),Image.LANCZOS).save(f'{name}-{s}.png')
