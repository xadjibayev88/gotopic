import sys,glob,os
from PIL import Image,ImageDraw
f=sorted(glob.glob(sys.argv[1]+'/*.jpg'));c=int(sys.argv[3]);w=int(sys.argv[4]);h=w*16//9;S=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,p in enumerate(f):
  m=Image.open(p).resize((w,h));ImageDraw.Draw(m).text((8,8),os.path.basename(p)[:5],fill='yellow');S.paste(m,(i%c*w,i//c*h))
S.save(sys.argv[2])
