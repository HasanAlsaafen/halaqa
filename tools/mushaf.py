"""مقابلة نص المصحف في التطبيق بنص مجمع الملك فهد، حرفا بحرف.

    python3 tools/mushaf.py UthmanicHafs-v-3.0.zip

الحزمة من صفحة المطورين في موقع المجمع (qurancomplex.gov.sa/quran-dev). نص التطبيق بترميز الإصدار 0.18 لأنه المطابق للخط
المستعمل، فتُوحَّد قبل المقابلة رموز التنوين المتتابع وعلامة الإمالة وكشيدة «كلا» وعلامة الربع. وهي فروق ترميز لا رسم.
"""
import io,json,re,sys,zipfile,glob,os
import xml.etree.ElementTree as ET
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
A=json.load(open(glob.glob(R+'/mushaf-*.json')[0],encoding='utf8'))
z=zipfile.ZipFile(sys.argv[1]);d=zipfile.ZipFile(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith('.docx')))))
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}';D=re.compile('\u06dd([\u0660-\u0669]+)');S=[];BS={}
for p in ET.fromstring(d.read('word/document.xml')).iter(W+'p'):
    q=''.join((r.text or '') if r.tag==W+'t' else ' ' if r.tag in(W+'br',W+'tab',W+'cr') else '' for r in p.iter()).replace('\xa0',' ').strip()
    if not q:continue
    if q.startswith('سُورَةُ'):S.append([]);continue
    if not D.search(q):BS[len(S)]=q;continue
    x=D.split(q)
    for t,n in zip(x[0::2],x[1::2]):S[-1].append(' '.join(t.replace('۞','').split()));assert int(n)==len(S[-1])
M={'\u0656':'\u08f2','\u0657':'\u08f0','\u065e':'\u08f1','\u06ea':'\u065c','۞':''}
f=lambda t:' '.join(''.join(M.get(c,c) for c in t).replace('\u0643\u0640\u064e\u0644','\u0643\u064e\u0644').split())
# موضعان يختلف ترميزهما ويتحد رسمهما: ٱلسَّيِّئُ والسين تحت الصاد في المصيطرون
SAME={(35,43),(52,37)}
bad=[(s+1,a+1) for s in range(114) for a in range(max(len(A[s]),len(S[s]))) if a>=len(A[s]) or a>=len(S[s]) or f(A[s][a])!=S[s][a] and (s+1,a+1) not in SAME]
print('كلمات',sum(len(t.split()) for s in A for t in s),'آيات',sum(map(len,A)),'مخالف',len(bad),bad[:20],'بسملة مشددة الباء',[k for k,v in BS.items() if '\u0628\u0651' in v])
sys.exit(bool(bad))
