import sys; from PIL import Image
out,cols,w,*fs=sys.argv[1:]; w=int(w); ims=[Image.open(f).convert("RGB") for f in fs]; ims=[i.resize((w,round(i.height*w/i.width))) for i in ims]
c=int(cols); h=max(i.height for i in ims); s=Image.new("RGB",(w*c,h*(-(-len(ims)//c))),"white")
for k,i in enumerate(ims): s.paste(i,(k%c*w,k//c*h))
s.save(out)
