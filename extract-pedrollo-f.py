"""Extract factual H-Q values from the official F 60-Hz PDF, not graph traces.
Usage: python extract-pedrollo-f.py F_EN-datasheet_60Hz.pdf output.json YYYY-MM-DD
Requires PyMuPDF (pip install pymupdf). Supply a lawfully obtained local PDF.
Fails on unexpected column geometry/row counts or independent summary mismatch.
"""
import fitz, json, re, sys, hashlib
from pathlib import Path
pdf,out,retrieved=sys.argv[1:]
doc=fitz.open(pdf)
url='https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/F_EN-datasheet_60Hz.pdf'
assert len(doc)==18 and '3450' in doc[1].get_text()
def numeric(w):return bool(re.fullmatch(r'\d+(?:\.\d+)?',w[4]))
def center(w):return (w[0]+w[2])/2
def row(words,w):return sorted([v for v in words if abs(v[3]-w[3])<2.0],key=center)
def roundq(q):return round(q*.06,5)
pumps=[]
for pi in range(2,14):
    words=doc[pi].get_text('words')
    headers=sorted([w for w in words if w[4]=='l/min' and w[1]>450 and w[0]>100],key=lambda w:w[3])
    for header in headers:
        columns=[v for v in row(words,header) if v[0]>header[2] and numeric(v)]
        flows=[float(v[4]) for v in columns]
        assert len(flows)>=6 and all(a<b for a,b in zip(flows,flows[1:])),(pi,flows)
        next_header=next((h[3] for h in headers if h[3]>header[3]),800)
        models=[w for w in words if re.fullmatch(r'\d+/\d+[A-Z]+',w[4]) and header[3]<w[3]<min(next_header-10,header[3]+120) and w[0]<160]
        for m in [w for w in models if any(v[4]=='F' and 0<=w[0]-v[2]<6 for v in row(words,w))]:
            line=row(words,m)
            name=m[4]
            power=[v for v in line if v[0]>m[2] and center(v)<center(columns[0])-10 and numeric(v)]
            assert len(power)==2,(pi,name,power)
            kw=float(power[0][4]); hp=float(power[1][4])
            assert abs(kw-hp*.7457)<max(.4,kw*.12),(name,kw,hp)
            points=[]; indices=[]
            for v in [v for v in line if numeric(v) and center(v)>center(columns[0])-8]:
                d=[abs(center(v)-center(c)) for c in columns]; j=d.index(min(d))
                assert min(d)<5 and j not in indices,(name,v,d)
                indices.append(j);points.append({'q':roundq(flows[j]),'h':float(v[4])})
            assert len(points)>=3 and indices==list(range(indices[0],indices[-1]+1)),(name,indices)
            brass=name.split('/')[0]+'/'+re.match(r'\d+',name.split('/')[1])[0] in ['32/160','32/200','40/125','40/160','40/200','50/125','50/160']
            shutoff=points.pop(0)['h'] if points[0]['q']==0 else None
            for phase in [3]+([1] if any(v[4]=='Fm' for v in line) else []):
                # 440 V winding availability differs by model, so only universal documented nominal options.
                # Page 15 gives 220/380 V three-phase and 220 V single-phase.
                p={'kind':'curve','manufacturer':'Pedrollo','model':('Fm ' if phase==1 else 'F ')+name,
                   'family':'End-suction centrifugal','source':url+'#page='+str(pi+1),'sourceDate':retrieved,
                   'sourceNote':'Manufacturer numerical H–Q table, 60 Hz. Motor nameplate output, not shaft load at duty. NPSH and efficiency plots not digitized. Verify local winding/trim and full operating range.',
                   'provenance':{'url':url,'retrieved':retrieved,'method':'numerical-table','location':f'PDF page {pi+1}; nameplate and materials pp. 15–16; limits p. 1','reuse':'public-factual-data','sha256':hashlib.sha256(Path(pdf).read_bytes()).hexdigest()},
                   'rpm':3450,'hz':60,'phase':phase,'voltages':[220] if phase==1 else [220,380],
                   'fluid':'clean-water','minTempC':-10,'maxTempC':90,'minAmbientC':-10,'maxAmbientC':40,'maxGaugeBar':10,'motorKw':kw,
                   'casing':'Cast iron','impeller':'Brass' if brass else 'Cast iron','curve':points}
                if shutoff is not None:p['shutoffH']=shutoff
                pumps.append(p)
# Independent cross-check against the summary table (p.2): first/last *positive* Q and corresponding H.
# Some published summary ranges may round or differ; fail rather than guessing.
txt=doc[1].get_text(sort=True)
import subprocess
summary=subprocess.check_output(['pdftotext','-f','2','-l','2','-layout',pdf,'-'],text=True)
rx=r'F\s+(\d+/\d+[A-Z]+)\s+(\d+(?:\.\d+)?)\s+\d+(?:\.\d+)?\s+(\d+)\s*[–-]\s*(\d+)\s+(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)'
expected={m[0]:tuple(map(float,m[1:])) for m in re.findall(rx,summary)}
actual={p['model'][2:]:p for p in pumps if p['phase']==3}
assert len(expected)==len(actual) and set(expected)==set(actual),(len(expected),len(actual),set(expected)-set(actual),set(actual)-set(expected))
for name,(kw,q0,q1,h0,h1) in expected.items():
 p=actual[name]; a,b=p['curve'][0],p['curve'][-1]
 assert abs(p['motorKw']-kw)<.001 and abs(a['q']-roundq(q0))<.01 and abs(b['q']-roundq(q1))<.01 and abs(a['h']-h0)<.5 and abs(b['h']-h1)<.5,(name,expected[name],a,b)
assert len({(p['model'],p['phase']) for p in pumps})==len(pumps)
Path(out).write_text(json.dumps({'pumps':pumps},indent=2)+'\n')
print(f'Validated {len(actual)} three-phase models and {len(pumps)-len(actual)} single-phase variants against manufacturer table.')
