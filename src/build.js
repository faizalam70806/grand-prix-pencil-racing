// Bundles src/ into ../grand-prix.html
const fs=require('fs'),p=require('path');const r=f=>fs.readFileSync(p.join(__dirname,f),'utf8'),b=f=>fs.readFileSync(p.join(__dirname,f)).toString('base64');
let h=r('template.html');const m={PATRICK:b('patrick.woff2'),GOCHI:b('gochi.woff2'),CABIN:b('cabin.woff2'),THREE:r('three.min.js'),GAME:['core.js','gfx.js','models.js','audio.js','ui.js','touch.js','main.js'].map(r).join('\n')};
for(const k in m)h=h.replace('%%'+k+'%%',()=>m[k]);fs.writeFileSync(p.join(__dirname,'../grand-prix.html'),h);console.log((h.length/1e6).toFixed(2)+' MB');
