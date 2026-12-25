# bash scripts/look.sh <tap|any|real> <times>: photographs both sizes and makes two sheets in scratch-look/
P=/private/tmp/os2-warm/venv/bin/python; rm -f scratch-look/*-$1-*.png
node scripts/shoot.mjs scratch-look laptop $1 $2 & node scripts/shoot.mjs scratch-look phone $1 $2 & wait
$P scripts/sheet.py scratch-look/l.png 2 900 scratch-look/laptop-$1-*.png; $P scripts/sheet.py scratch-look/p.png 6 330 scratch-look/phone-$1-*.png
