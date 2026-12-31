"""Coordinate-based extractor for publicly accessible Pedrollo 2CP, 2-5CR, and 6SR numerical tables.
Usage: python extract-pedrollo-multistage.py SERIES source.pdf output.json YYYY-MM-DD
No downloads, graph reconstruction, or missing-cell filling. PDF revisions must be reviewed.
"""
import fitz, re, sys, json, hashlib
from pathlib import Path
series,pdf,out,date=sys.argv[1:]
assert series in ('2CP','2-5CR','6SR')
doc=fitz.open(pdf)
assert len(doc)==(8 if series=='6SR' else 4)
base='https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/'+series+'_EN-datasheet_60Hz.pdf'
def numeric(w):return bool(re.fullmatch(r'\d+(?:\.\d+)?',w[4]))
def center(w):return (w[0]+w[2])/2
def row(words,w):return sorted([v for v in words if abs(v[3]-w[3])<2],key=center)
output=[]
pages=range(1,4) if series=='6SR' else range(1,3) if series=='2CP' else [1]
for pi in pages:
 words=doc[pi].get_text('words')
 headers=sorted([w for w in words if w[4]=='l/min' and w[1]>450 and 100<w[0]<300],key=lambda w:w[3])
 for header in headers:
  columns=[w for w in row(words,header) if w[0]>header[2] and numeric(w)]
  flows=[float(w[4]) for w in columns]
  assert len(flows)>=6 and all(a<b for a,b in zip(flows,flows[1:])),(series,pi,flows)
  next_header=next((w[3] for w in headers if w[3]>header[3]),820)
  if series=='2CP':next_header=min(next_header,min((w[3] for w in words if w[4]=='ABSORPTION'),default=820))
  for m in words:
   pat={'2CP':r'\d+/\d+[A-Z]+','2-5CR':r'[2-5]CR','6SR':r'\d+G/\d+'}[series]
   if not re.fullmatch(pat,m[4]) or not header[3]<m[3]<min(next_header-12,header[3]+180 if series=='2-5CR' else header[3]+145) or m[0]>160:continue
   line=row(words,m)
   if series=='2-5CR':
    # The separate CRm and CR model columns share a numeric performance row.
    if not any(re.fullmatch(r'[2-5]CRm',x[4]) for x in line):continue
    designation=next(v[4] for v in line if v[0]>m[2] and v[4] in ('80','100'))
    name=m[4]+' '+designation; stages=int(m[4][0]); ph=[1,3]; left=m[2]+5
   else:
    prefix=series; name=prefix+' '+m[4]; stages=2 if series=='2CP' else None; ph=[3]; left=m[2]
    if not any(v[4]==prefix and 0<=m[0]-v[2]<6 for v in line):continue
   power=[v for v in line if v[0]>left and center(v)<center(columns[0])-7 and numeric(v)]
   if series=='2-5CR' and power[0][4] in ['80','100']:power=power[1:]
   if series=='6SR':assert len(power)==3; stages=int(power.pop(0)[4])
   assert len(power)==2,(series,pi,name,power)
   kw,hp=map(lambda x:float(x[4]),power)
   assert abs(kw-hp*.7457)<max(.1,kw*.12),(name,kw,hp)
   points=[]; idx=[]
   if series=='2-5CR':
    # Some adjacent numerals are joined by PDF text extraction. Assign individual characters
    # to their true column by x-coordinate instead of guessing how to split the string.
    chars=[c for block in doc[pi].get_text('rawdict')['blocks'] if 'lines' in block for ln in block['lines'] for span in ln['spans'] for c in span['chars'] if abs(c['bbox'][3]-m[3])<2]
    for j,col in enumerate(columns):
     cell=''.join(c['c'] for c in sorted(chars,key=lambda c:c['bbox'][0]) if abs((c['bbox'][0]+c['bbox'][2])/2-center(col))<9.3).strip()
     if not cell:continue
     assert re.fullmatch(r'\d+(?:\.\d+)?',cell),(name,j,cell)
     idx.append(j);points.append({'q':round(flows[j]*.06,5),'h':float(cell)})
   else:
    for v in [x for x in line if numeric(x) and center(x)>center(columns[0])-6]:
     ds=[abs(center(v)-center(c)) for c in columns]; j=ds.index(min(ds))
     assert min(ds)<5 and j not in idx,(series,name,v,ds)
     idx.append(j);points.append({'q':round(flows[j]*.06,5),'h':float(v[4])})
   assert len(points)>=3 and idx==list(range(idx[0],idx[-1]+1)),(series,name,idx)
   shutoff=points.pop(0)['h'] if points[0]['q']==0 else None
   for phase in ph:
    variant=name.replace('CR ','CRm ') if phase==1 else name
    p=dict(kind='curve',manufacturer='Pedrollo',model=variant,family={'2CP':'Two-impeller centrifugal','2-5CR':'Multistage centrifugal','6SR':'Submersible multistage centrifugal'}[series],source=base+'#page='+str(pi+1),sourceDate=date,
     sourceNote='Manufacturer numerical H–Q points. Motor rating is nameplate output; NPSH, actual speed, shaft load and efficiency not inferred.',
     provenance=dict(url=base,retrieved=date,method='numerical-table',location=f'PDF page {pi+1}; operating limits page 1',reuse='public-factual-data',sha256=hashlib.sha256(Path(pdf).read_bytes()).hexdigest()),
     hz=60,phase=phase,stages=stages,motorKw=kw,fluid='clean-water',curve=points)
    if shutoff is not None:p['shutoffH']=shutoff
    if series=='2CP':p.update(voltages=[220,380],minTempC=-10,maxTempC=90,minAmbientC=-10,maxAmbientC=40,maxGaugeBar=10,casing='Cast iron',impeller='Brass')
    elif series=='2-5CR':p.update(voltages=[220,380] if phase==3 else [220] if name=='5CR 100' else [110,220],minTempC=-10,maxTempC=60,maxAmbientC=40,maxGaugeBar=7,casing='Stainless steel 304',impeller='Stainless steel 304')
    else:p.update(voltages=[380],maxTempC=40,installation='submersible',sourceNote=p['sourceNote']+' Submersible installation only; verify immersion, well diameter, minimum motor cooling velocity (8 cm/s), depth and orientation.')
    output.append(p)
assert len({(x['model'],x['phase']) for x in output})==len(output)
assert len(output)=={'2CP':9,'2-5CR':14,'6SR':31}[series],(series,len(output))
Path(out).write_text(json.dumps(dict(pumps=output),indent=2)+'\n')
print(series,len(output))
