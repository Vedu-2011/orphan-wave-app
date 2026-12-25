# Photographs the other pages at both sizes into scratch-look/. bash scripts/pages.sh
P=/private/tmp/os2-warm/venv/bin/python
for p in how misses waves own nope; do for s in laptop phone; do node -e '
const {chromium}=require("@playwright/test");(async()=>{const [p,s]=process.argv.slice(1),b=await chromium.launch(),ph=s=="phone",g=await b.newPage({viewport:ph?{width:375,height:812}:{width:1440,height:900}});
await g.goto("http://localhost:3161/"+p);if(p=="own"){await g.getByRole("button",{name:/Bismarck/}).click();await g.locator(".result").waitFor({timeout:40000})}
const H=await g.evaluate(()=>document.documentElement.scrollHeight);for(let y=0;y<Math.min(H,7000);y+=700){await g.evaluate(y=>scrollTo(0,y),y);await g.waitForTimeout(60)}await g.waitForTimeout(500);await g.evaluate(()=>scrollTo(0,0));
await g.screenshot({path:`scratch-look/page-${s}-${p}.png`,fullPage:true,clip:{x:0,y:0,width:ph?375:1440,height:Math.min(H,ph?3200:+(process.env.TALL||3200))}});console.log(p,s,H,await g.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await b.close()})()' $p $s & done; wait; done
$P scripts/sheet.py scratch-look/pl.png 5 400 scratch-look/page-laptop-*.png & $P scripts/sheet.py scratch-look/pp.png 5 375 scratch-look/page-phone-*.png & wait
