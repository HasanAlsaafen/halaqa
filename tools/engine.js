// يحمّل محرك الأحكام من index.html لتشغيله في Node
const path=require('path'),R=path.join(__dirname,'..');
const fs=require('fs');const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
const src=html;
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw a;return src.slice(i,j)};
const SURAH=eval(src.match(/const SURAH=(.*?\.split\(","\))/s)[1]);
let code=cut('const TAJ_G=[','const errLoc=');
const QURAN=JSON.parse(fs.readFileSync(path.join(R,fs.readdirSync(R).find(f=>/^mushaf-/.test(f))),'utf8')),POEMS=JSON.parse(fs.readFileSync(path.join(R,'poems.json'),'utf8'));
const esc=x=>x;
module.exports=new Function('QURAN','POEMS','SURAH','esc',code+';return{mmInfo,mmNote,taInfo,MMX,TA_L,MM_SK,tjAyah,TAJ_SUB,harfs,harfInfo,tajInfo,hrHas,HR_N,HR_M,HR_S,errCat,TAJ_G,TAJ_V,tajVerse}')(QURAN,POEMS,SURAH,esc);
module.exports.QURAN=QURAN;module.exports.POEMS=POEMS;module.exports.SURAH=SURAH;
