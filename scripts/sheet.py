import sys, glob
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 5
fs = sorted(glob.glob(d + '/f*.jpg'))
W, H = 324, 576
rows = (len(fs) + cols - 1) // cols
sh = Image.new('RGB', (cols * W, rows * (H + 30)), 'white')
for i, p in enumerate(fs):
    im = Image.open(p).resize((W, H))
    x, y = (i % cols) * W, (i // cols) * (H + 30)
    sh.paste(im, (x, y + 30))
    ImageDraw.Draw(sh).text((x + 6, y + 8), p.split('/')[-1], fill='black')
sh.save(out, quality=88)
