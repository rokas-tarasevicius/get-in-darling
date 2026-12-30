"""Build the contact print from the Blender turnarounds and workshop screenshots."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

src = Path('/tmp/bl-cars')
out = src/'sheet.jpg'
out.parent.mkdir(exist_ok=True, parents=True)
dark, white, yellow, grey = '#12181b', '#f0efe9', '#ffad37', '#a8b2b4'
page = Image.new('RGB',(1740,3350),dark)
d = ImageDraw.Draw(page)

def label(x,y,text,size=24,color=white,anchor='la'):
    d.text((x,y),text,font=ImageFont.load_default(size),fill=color,anchor=anchor)

def photo(x,y,w,h,name,caption):
    frame=Image.open(src/(name+'.png')).convert('RGB')
    page.paste(ImageOps.fit(frame,(w,h),method=Image.Resampling.LANCZOS),(x,y))
    label(x,y+h+11,caption,23)

label(48,34,'GET IN, DARLING',53,yellow)
label(1692,45,'LONDON    /    VEHICLE STUDIES',28,white,'ra')
d.line((48,114,1692,114),fill=grey,width=1)
label(48,140,'The electric black cab',39)
label(1692,151,'CHROME     /     THREE.JS',21,grey,'ra')
photo(48,212,812,492,'studio','In service')
photo(880,212,812,492,'wet','Night shift in the rain')
for i,(name,caption) in enumerate([('cockpit','Driver’s view and passenger mirror'),
                                   ('bench','Rear compartment'),('doors','Kerbside pickup')]):
    photo(48+i*555,778,534,332,name,caption)
d.line((48,1189,1692,1189),fill=grey,width=1)
label(48,1215,'London traffic',39)
label(1692,1225,'BLENDER     /     THREE LEVELS OF DETAIL',21,grey,'ra')
rows = [
    ('bus','Double-decker'), ('ev','Small electric car'), ('taxi','Street cab'),
    ('hatch','Hatchback'), ('saloon','Saloon'), ('estate','Estate'),
    ('compact','City car'), ('suv','SUV'), ('van','Small van'),
    ('luton','Luton van'), ('lorry','Lorry'), ('bin-lorry','Refuse lorry'),
    ('police','Police car'), ('ambulance','Ambulance'), ('fire','Fire engine'),
    ('moped','Delivery moped'), ('cycle','Pedal bike'), ('ebike','Hire bike')]
for i,(name,caption) in enumerate(rows):
    view = 'rear' if name in ('estate','bin-lorry','police','van','moped') else 'front'
    photo(48+(i%3)*555,1282+(i//3)*340,534,279,f'{name}-0-{view}',caption)
page.save(out,quality=92,subsampling=0,optimize=True)
