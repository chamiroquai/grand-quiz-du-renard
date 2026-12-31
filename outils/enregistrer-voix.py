"""Enregistre les phrases du renard qui manquent dans sons/renard/, avec sa voix, puis met à jour la liste.
A lancer à la racine du projet : python outils/enregistrer-voix.py
Il faut : pip install qwen-tts num2words soundfile, ainsi que Node et ffmpeg. Compter environ une seconde de calcul par seconde de voix."""
import os,re,subprocess,numpy as np,soundfile as sf,torch
from num2words import num2words
from qwen_tts import Qwen3TTSModel
D='sons/renard'; REF='outils/voix-renard.wav'
# Ce qu'il faut écrire autrement pour que ce soit bien prononcé.
SP={'H2O':'H deux O','0 °C':'zéro degré','2016-2017':'deux mille seize et deux mille dix-sept','2001-2002':'deux mille un','°C':' degrés','km/s':'kilomètres par seconde','km/h':'kilomètres heure','3,14159':'trois virgule quatorze cent quinze','Canal+':'Canal Plus','72 %':'soixante-douze pour cent','N° 5':'numéro cinq','+2':'plus deux','+4':'plus quatre','3615':'trente-six quinze',
'François Ier':'François premier','XVIII':'dix-huit','XVI':'seize','XIV':'quatorze','XIII':'treize','XV':'quinze','VII':'sept','Élisabeth II':'Élisabeth deux','Henri IV':'Henri quatre','aux JO':'aux Jeux olympiques','les JO':'les Jeux olympiques','AFK':'A.F.K.','GG':'G.G.','TVA':'T.V.A.','RSA':'R.S.A.','EPS':'E.P.S.','TGV':'T.G.V.','VHS':'V.H.S.','2 CV':'deux chevaux','La DS':'la D.S.','BD':'bédé','GPS':'G.P.S.','OVNI':'ovni','SAMU':'Samu','ABBA':'Abba','IKEA':'Ikéa','PAS':'pas','CHAT':'chat','RENARD':'renard','100 mètres':'cent mètres','18 juin':'dix-huit juin','1er':'premier','1 bonne':'une bonne','1 point':'un point'}
def oral(t):
    for a,b in SP.items():
        t=re.sub((r'\b' if a[0].isalnum() else '')+re.escape(a)+(r'\b' if a[-1].isalnum() else ''),b,t)
    t=re.sub(r'(\d) (?=\d{3}\b)',r'\1',t)
    for u,m in {'km':'kilomètres','kg':'kilos','cm':'centimètres','mm':'millimètres','m':'mètres'}.items(): t=re.sub(r'(\d) ?'+u+r'\b(?!/)',r'\1 '+m,t)
    t=re.sub(r'(\d+),(0*)(\d+)',lambda m:num2words(int(m[1]),lang='fr')+' virgule '+'zéro '*len(m[2])+num2words(int(m[3]),lang='fr'),t)
    t=re.sub(r'années 19(\d0)',r'années \1',t)
    t=re.sub(r'\d+',lambda m:num2words(int(m[0]),lang='fr'),t)
    t=re.sub(r'(vingt|trente|quarante|cinquante|soixante) et un (?=bonnes)',r'\1 et une ',t)
    t=re.sub(r'\s+',' ',re.sub(r' ([,.])',r'\1',t)).strip()
    return re.sub(r'(^|[.!?] )([a-zàéê])',lambda m:m[1]+m[2].upper(),t)
def lire(): return [l.split('\t') for l in subprocess.run(['node','outils/lister-paroles.mjs'],capture_output=True,text=True,encoding='utf8',check=True).stdout.splitlines()]
def ecrire(k,w,sr,t):
    a=np.abs(w); on=np.where(a>.012)[0]
    if len(on)==0: return
    w=w[max(0,on[0]-int(.04*sr)):on[-1]+int(.12*sr)]
    w=w*min(.11/np.sqrt(np.mean(w[np.abs(w)>.012]**2)),.95/np.abs(w).max()); n=int(.03*sr); w[-n:]*=np.linspace(1,0,n)
    v=len(t)/(len(w)/sr); lent=['-af',f'atempo={max(.84,21.5/v):.3f}'] if v>22 else [] # une phrase dite trop vite est ralentie
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-',*lent,'-b:a','40k',f'{D}/{k}.mp3'],input=w.astype(np.float32).tobytes(),check=True)
GARDE=4
def charger():
    a,sr=sf.read(REF,dtype='float32'); court=a[:int(4.95*sr)]
    m=Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-0.6B-Base",device_map="cpu",dtype=torch.bfloat16)
    c=m.create_voice_clone_prompt(ref_audio=(court,sr),ref_text="Bonsoir à tous ! Je suis votre présentateur. Un renard. Pas un chat !")
    f=m.create_voice_clone_prompt(ref_audio=REF,ref_text="x",x_vector_only_mode=True)
    c[0].ref_spk_embedding=f[0].ref_spk_embedding
    tk=m.model.speech_tokenizer; tk.model.to(torch.float32); od=tk.decode; n=int(c[0].ref_code.shape[0])-GARDE
    # On ne redécode pas toute la voix de référence : 1 s de contexte suffit, remplacée par du silence qui sera coupé.
    def dec(l,*a,**k):
        w,sr=od([{**x,'audio_codes':x['audio_codes'][n:]} for x in l],*a,**k)
        r=[np.concatenate([np.zeros(round(len(x)/(y['audio_codes'].shape[0]-n)*n),np.float32),x]) for x,y in zip(w,l)]
        return r,sr
    tk.decode=dec
    return m,c

L=lire(); T=sorted(((k,oral(t)) for k,t in L if not os.path.exists(f'{D}/{k}.mp3')),key=lambda x:len(x[1])); print(len(T),'phrases à enregistrer')
if T: m,p=charger()
for i in range(0,len(T),8):
    B=T[i:i+8]; g=max(len(t) for _,t in B)
    w,sr=m.generate_voice_clone(text=[t for _,t in B],language=['French']*len(B),voice_clone_prompt=p,max_new_tokens=int(12.5*(g/9+2.5)))
    for (k,t),x in zip(B,w): ecrire(k,x,sr,t)
    print(min(i+8,len(T)),'/',len(T),flush=True)
cles={k for k,_ in L}
for f in os.listdir(D):
    if f.endswith('.mp3') and f[:-4] not in cles: os.remove(f'{D}/{f}')
open(f'{D}/liste.txt','w').write('\n'.join(sorted(k for k in cles if os.path.exists(f'{D}/{k}.mp3')))+'\n')
