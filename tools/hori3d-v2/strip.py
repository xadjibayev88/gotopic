import sys
from PIL import Image
p,n=sys.argv[1],int(sys.argv[2]);a=[Image.open(f'{p}_{i}.png') for i in range(n)];w,h=a[0].size;c=int(sys.argv[3]) if len(sys.argv)>3 else n;W=Image.new('RGBA',(w*c,h*((n+c-1)//c)),(150,120,235,255))
for i,x in enumerate(a):W.alpha_composite(x,(w*(i%c),h*(i//c)))
W.convert('RGB').save(p+'.png')
