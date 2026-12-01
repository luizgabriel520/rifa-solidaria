import {useState,useEffect} from 'react';
import {motion,AnimatePresence,MotionConfig} from 'framer-motion';
import {Heart,Copy,Check,MessageCircle,Download,Upload,Home,Lock,Ticket,Info,Trophy,Clover,Instagram} from 'lucide-react';
import {load,save,apply,stats,brl,PRICE,WHATSAPP,KEY,MIN_PASSWORD,MAX_NAME,MAX_PHONE,MAX_BACKUP_BYTES,participantsCsv,financeCsv,backupJson,parseBackup,makeAuth,checkPassword,passwordProblem,lockRemaining,registerFail,resetFails,takeLoadIssue,logEvent,errMsg,cleanName,cleanPhone,type State,type Op,type Person} from './store';
import {signIn,signOut,changePassword,fetchPublic,pullNumbers,pushNumbers} from './supabase';

const PIX='(67) 99323-0019';
const Grid=({nums,sel,onClick}:{nums:{id:string;status:string}[];sel?:string[];onClick:(id:string)=>void})=>(
 <div className="grid">{nums.map(n=><motion.button key={n.id} whileTap={{scale:.9}} animate={{scale:sel?.includes(n.id)?1.08:1}} transition={{type:'spring',stiffness:500,damping:28}} className={`num ${sel?.includes(n.id)?'selected':n.status}`} onClick={()=>onClick(n.id)} aria-label={`Número ${n.id}`}>{n.id}</motion.button>)}</div>);

function Public(){
 const [sel,setSel]=useState<string[]>([]);const [name,setName]=useState('');const [phone,setPhone]=useState('');const [err,setErr]=useState('');const [copied,setCopied]=useState(false);
 const [nums,setNums]=useState<{id:string;status:string}[]>(()=>Array.from({length:300},(_,i)=>({id:String(i+1).padStart(3,'0'),status:'available'})));
 useEffect(()=>{let on=true;const f=()=>fetchPublic().then(d=>{if(on&&Array.isArray(d)&&d.length)setNums(d.map(n=>({id:n.id,status:n.status})))}).catch(()=>{});f();const t=setInterval(f,20000);return()=>{on=false;clearInterval(t)}},[]);
 const toggle=(id:string)=>nums.find(n=>n.id===id)?.status!=='available'?undefined:setSel(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id].sort());
 const send=()=>{const nm=cleanName(name);if(!nm||nm.split(' ').length<2)return setErr('Informe seu nome completo (apenas letras).');if(!cleanPhone(phone))return setErr('Informe um telefone com DDD.');if(!sel.length)return setErr('Escolha ao menos um número.');setErr('');
  const msg=`Olá! Tenho interesse em participar da Rifa Solidária do Sr. Orlando Cuevas.\n\nMeu nome: ${nm}\n\nNúmeros desejados: ${sel.join(', ')}\n\nQuantidade: ${sel.length}\n\nValor total: ${brl(sel.length*PRICE)}\n\nGostaria de confirmar a disponibilidade desses números.`;
  window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`,'_blank','noopener,noreferrer')};
 return <main className="site" id="top"><div className="frame">
  <nav className="nav"><a className="brand" href="#top"><img src="./img/heart.png" alt=""/><img src="./img/logo.png" alt="Rifa Solidária"/></a>
   <div className="links"><a href="#top">Início</a><a href="#como">Como Participar</a><a href="#premios">Premiações</a><a href="#contato">Contato</a></div>
   </nav>
  <header className="hero2"><img className="portrait" src="./img/portrait.png" alt="Sr. Orlando Cuevas"/>
   <motion.div className="htext" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.6}}>
    <h1><span className="r">Rifa</span><span className="s">Solidária</span></h1><p className="tag">Em prol do tratamento de saúde do</p><h2 className="nm">Sr. Orlando Cuevas</h2>
    <p>Vamos unir forças para ajudar nas despesas do tratamento de saúde. Sua participação faz a diferença!</p>
    <div className="row"><a className="btn gold" href="#numeros"><Ticket className="inline size-5 mr-2 -mt-1"/>Escolher meus números</a><a className="btn ghost light" href="#como"><Info className="inline size-5 mr-2 -mt-1"/>Como participar</a></div></motion.div>
   <aside className="prizes2" id="premios"><h3><Trophy className="inline size-6 mr-2 -mt-1"/>Premiações</h3>
    {[['1º Prêmio','Celular','R$ 900,00','p1'],['2º Prêmio','Cesta de Natal','R$ 300,00','p2'],['3º Prêmio','Vale-compras no Léo Lanches','R$ 200,00','p3']].map(p=><div className="pz" key={p[0]}><img src={`./img/${p[3]}.png`} alt=""/><div><b>{p[0]}:</b><span>{p[1]}</span><em>{p[2]}</em></div></div>)}</aside></header>
  <section className="lower"><div className="sobre"><h3><Clover className="inline size-6 mr-2 -mt-1 text-em"/>Sobre a Campanha</h3><p>Esta rifa solidária foi criada com muito carinho para ajudar o Sr. Orlando Cuevas em seu tratamento de saúde. Contamos com o seu apoio e generosidade nesta causa tão importante.</p><p className="script">Juntos podemos mais!</p></div>
   <div className="gridpanel" id="numeros"><h3><Ticket className="inline size-5 mr-2 -mt-1"/>Escolha seus números</h3>
    <div className="legend"><i className="num available"/>Disponível <i className="num reserved"/>Reservado <i className="num paid"/>Vendido <i className="num selected"/>Selecionado</div>
    <Grid nums={nums} sel={sel} onClick={toggle}/>
    <div className="total"><span>Selecionados: <b className="chip">{sel.length}</b> · Valor por número: <b>{brl(PRICE)}</b></span><strong>Total: {brl(sel.length*PRICE)}</strong></div>
    <p className="note light">Os números são atualizados automaticamente. O organizador confirma a disponibilidade pelo WhatsApp.</p></div></section>
  <section className="reqform"><h3>Solicite seus números</h3><div className="form"><input placeholder="Nome completo" autoComplete="name" maxLength={MAX_NAME} value={name} onChange={e=>setName(e.target.value)}/><input placeholder="Telefone / WhatsApp" inputMode="tel" autoComplete="tel" maxLength={MAX_PHONE} value={phone} onChange={e=>setPhone(e.target.value)}/>
    <input readOnly value={sel.length?sel.join(', '):'Nenhum número selecionado'}/>{err&&<p className="err" role="alert">{err}</p>}
    <button className="btn gold" onClick={send}><MessageCircle className="inline size-5 mr-2 -mt-1"/>Solicitar números pelo WhatsApp</button>
    <p className="note">A solicitação não garante a reserva: o organizador confirma a disponibilidade pelo WhatsApp.</p><p className="note">Privacidade: seu nome e telefone não são gravados neste site; só seguem na mensagem enviada por você ao organizador. <a href="#privacidade">Saiba mais</a>.</p></div></section>
  <section className="pixbar" id="como"><div className="pixl"><h3>Pagamento via PIX</h3><small>Chave PIX (telefone):</small><div className="pill">{PIX}</div><small>Titular: Leonardo Moisés Mieres Cuevas</small></div>
   <button className="btn gold" onClick={()=>navigator.clipboard.writeText(PIX).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2000)})}>{copied?<><Check className="inline size-5 mr-2 -mt-1"/>Chave copiada!</>:<><Copy className="inline size-5 mr-2 -mt-1"/>Copiar chave</>}</button>
   <p className="pixr"><Check className="inline size-6 mr-2 text-green-400"/>Após o pagamento, confirme com o organizador.</p></section>
  <section className="priv" id="privacidade"><h3>Privacidade (LGPD)</h3>
   <p><b>Finalidade:</b> organizar a rifa solidária em prol do tratamento de saúde do Sr. Orlando Cuevas (reserva de números e confirmação de pagamentos).</p>
   <p><b>Dados tratados:</b> nome, telefone e números escolhidos, informados por você ao organizador pelo WhatsApp. Esta página não grava nem envia esses dados a nenhum servidor: o formulário apenas monta a mensagem que você mesmo envia.</p>
   <p><b>Guarda e acesso:</b> o organizador registra os participantes em um painel restrito, apenas para controle da campanha. Os dados ficam em banco de dados protegido, acessível apenas ao organizador. Nomes e telefones <b>não</b> são exibidos publicamente: o site mostra só se cada número está disponível, reservado ou vendido.</p>
   <p><b>Seus direitos:</b> para consultar, corrigir ou pedir a exclusão dos seus dados, fale com o organizador pelo WhatsApp. Os dados são eliminados ao fim da campanha.</p></section>
  <footer id="contato"><span><Heart className="inline size-4 mr-1 -mt-1 text-gold"/><i className="script">Obrigado por fazer parte desta corrente do bem!</i></span><span><a href="#privacidade">Privacidade</a> · Desenvolvido por <b>WEBPAGEART</b> <a href="https://www.instagram.com/webpageart/" target="_blank" rel="noopener noreferrer" aria-label="Instagram da WEBPAGEART" title="Conheça meus trabalhos no Instagram"><Instagram className="inline size-5 ml-1 -mt-1 text-gold"/></a></span></footer></div></main>}

const IDLE_MS=10*60*1000;
function Admin(){
 const [st,setSt]=useState<State>(load);const [issue]=useState(takeLoadIssue);const [ok,setOk]=useState(false);const [pw,setPw]=useState('');const [pw2,setPw2]=useState('');const [busy,setBusy]=useState(false);const [cur,setCur]=useState<string|null>(null);const [name,setName]=useState('');const [phone,setPhone]=useState('');const [msg,setMsg]=useState('');const [q,setQ]=useState('');const [f,setF]=useState('');const [bn,setBn]=useState('');const [bname,setBname]=useState('');const [bphone,setBphone]=useState('');const [bst,setBst]=useState<'reserve'|'pay'>('reserve');
 const commit=(next:State)=>{save(next);setSt(next);pushNumbers(next.numbers).catch(e=>setMsg('Salvo neste navegador, mas não sincronizou com o servidor: '+errMsg(e)))};
 // Toda operação parte do estado MAIS RECENTE do armazenamento (evita sobrescrever alterações feitas em outra aba).
 const run=(op:Op,ids:string[],p?:Person)=>{try{commit(apply(load(),ids,op,p));setMsg('Operação concluída.');setCur(null)}catch(e){setMsg(errMsg(e))}};
 const lock=()=>{signOut();setOk(false);setPw('');setPw2('');setCur(null);setMsg('Painel bloqueado.')};
 useEffect(()=>{const h=(e:StorageEvent)=>{if(e.key===KEY)setSt(load())};window.addEventListener('storage',h);return()=>window.removeEventListener('storage',h)},[]);
 useEffect(()=>{if(!ok)return;const idle=()=>{signOut();setOk(false);setPw('');setPw2('');setCur(null);setMsg('Painel bloqueado por inatividade.')};let t=setTimeout(idle,IDLE_MS);const reset=()=>{clearTimeout(t);t=setTimeout(idle,IDLE_MS)};const ev=['pointerdown','keydown','scroll'];ev.forEach(x=>window.addEventListener(x,reset,{passive:true}));return()=>{clearTimeout(t);ev.forEach(x=>window.removeEventListener(x,reset))}},[ok]);
 const first=false;const [email,setEmail]=useState('');
 const login=async()=>{if(busy)return;setBusy(true);
  try{await signIn(email.trim(),pw);const r=await pullNumbers();const loc=load();
   const useLoc=r.every(n=>n.status==='available')&&loc.numbers.some(n=>n.status!=='available'); // migra dados antigos deste navegador
   const next=useLoc?loc:{...loc,numbers:r};if(useLoc)await pushNumbers(next.numbers);
   save(next);setSt(next);setOk(true);setMsg('');setPw('')
  }catch(e){setMsg(errMsg(e))}finally{setBusy(false)}};
 if(!ok)return <main className="wrap login"><h2>Painel administrativo</h2>{issue&&<p className="err" role="alert">{issue}</p>}<p className="note">{first?`Primeiro acesso neste navegador: crie uma senha (mínimo ${MIN_PASSWORD} caracteres).`:'Entre com o e-mail e a senha do administrador.'}</p>
  <input type="email" autoComplete="username" maxLength={120} value={email} onChange={e=>setEmail(e.target.value)} placeholder="E-mail"/><input type="password" autoComplete={first?'new-password':'current-password'} maxLength={128} value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')login()}} placeholder="Senha"/>{first&&<input type="password" autoComplete="new-password" maxLength={128} value={pw2} onChange={e=>setPw2(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')login()}} placeholder="Repita a senha"/>}{msg&&<p className="err" role="alert">{msg}</p>}
  <button className="btn gold" disabled={busy} onClick={login}>Entrar</button></main>;
 const s=stats(st);const n=st.numbers.find(x=>x.id===cur);
 const dl=(c:string,fname:string,t='text/csv;charset=utf-8')=>{const url=URL.createObjectURL(new Blob([c],{type:t}));const a=document.createElement('a');a.href=url;a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 const day=new Date().toISOString().slice(0,10);
 const list=st.numbers.filter(x=>(!f||x.status===f)&&(!q||[x.id,x.name,x.phone].some(v=>v?.toLowerCase().includes(q.toLowerCase()))));
 const bulk=()=>{const ids=bn.split(/[\s,;]+/).filter(Boolean).map(v=>/^\d{1,3}$/.test(v)?v.padStart(3,'0'):v);try{commit(apply(load(),ids,bst,{name:bname,phone:bphone}));setMsg(`${ids.length} número(s) cadastrado(s).`);setBn('');setBname('');setBphone('')}catch(e){setMsg(errMsg(e))}};
 const report=(kind:string,csv:string,fname:string)=>{try{dl(csv,fname);commit(logEvent(load(),`Relatório exportado (${kind})`))}catch(e){setMsg(errMsg(e))}};
 const exp=async()=>{try{const c=load();dl(await backupJson(c),`rifa-backup-${day}.json`,'application/json');commit(logEvent(c,'Backup exportado'))}catch(e){setMsg(errMsg(e))}};
 const imp=async(file?:File)=>{if(!file)return;try{
  if(file.size>MAX_BACKUP_BYTES)throw new Error('Arquivo grande demais (limite de 512 KB).');
  const d=await parseBackup(await file.text());const t=stats(d);
  if(!confirm(`Substituir TODOS os dados atuais pelo backup (${t.paid} pagos, ${t.res} reservados)? Esta ação não pode ser desfeita. A senha do painel não é alterada.`))return;
  commit(logEvent({...d,config:load().config},`Backup importado (${t.paid} pagos, ${t.res} reservados)`));setMsg('Backup importado com sucesso.')}catch(e){setMsg(errMsg(e))}};
 return <main className="wrap admin"><div className="atop"><img src="./img/heart.png" alt=""/><img src="./img/logo.png" alt="Rifa Solidária"/><span><Lock className="inline size-4 mr-1"/>Olá, Administrador! · Sistema Local</span></div><h2>Dashboard</h2>
  {issue&&<p className="err" role="alert">{issue}</p>}
  <div className="cards">{([['Total',300],['Disponíveis',s.free],['Reservados',s.res],['Pagos',s.paid],['Recebido',brl(s.received)],['Pendente',brl(s.pending)]] as const).map(c=><motion.div key={c[0]} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}><small>{c[0]}</small><b>{c[1]}</b></motion.div>)}</div>
  {msg&&!n&&<p className="note" role="status">{msg}</p>}
  <h3>Cadastrar participante</h3><div className="form"><input placeholder="Números (ex.: 001, 002, 150)" value={bn} onChange={e=>setBn(e.target.value)}/><input placeholder="Nome completo" maxLength={MAX_NAME} value={bname} onChange={e=>setBname(e.target.value)}/><input placeholder="Telefone" maxLength={MAX_PHONE} value={bphone} onChange={e=>setBphone(e.target.value)}/><select value={bst} onChange={e=>setBst(e.target.value as 'reserve'|'pay')}><option value="reserve">Reservado</option><option value="pay">Pago</option></select><button className="btn gold" onClick={bulk}>Cadastrar</button></div>
  <h3>Grade</h3><div className="row"><input placeholder="Buscar por nome, telefone ou número" value={q} onChange={e=>setQ(e.target.value)}/><select value={f} onChange={e=>setF(e.target.value)}><option value="">Todos</option><option value="available">Disponíveis</option><option value="reserved">Reservados</option><option value="paid">Pagos</option></select></div><p className="note">{list.length} número(s) exibido(s)</p>
  <Grid nums={list} onClick={id=>{const x=st.numbers.find(y=>y.id===id)!;setMsg('');setCur(id);setName(x.name||'');setPhone(x.phone||'')}}/>
  <AnimatePresence>{n&&<motion.div className="modal" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><motion.div initial={{y:24,scale:.96}} animate={{y:0,scale:1}}><h3>Número {n.id} — {n.status==='paid'?'Pago':n.status==='reserved'?'Reservado':'Disponível'}</h3>
   <input placeholder="Nome completo" maxLength={MAX_NAME} value={name} onChange={e=>setName(e.target.value)}/><input placeholder="Telefone" maxLength={MAX_PHONE} value={phone} onChange={e=>setPhone(e.target.value)}/>{msg&&<p className="err" role="alert">{msg}</p>}
   <div className="row">{n.status==='available'&&<button className="btn gold" disabled={!name||!phone} onClick={()=>run('reserve',[n.id],{name,phone})}>Marcar como reservado</button>}
    {n.status!=='paid'&&<button className="btn gold" disabled={!name||!phone} onClick={()=>run('pay',[n.id],{name,phone})}>Confirmar pagamento</button>}
    {n.status!=='available'&&<button className="btn ghost" disabled={!name||!phone} onClick={()=>run('edit',[n.id],{name,phone})}>Salvar dados</button>}
    {n.status!=='available'&&<button className="btn ghost" onClick={()=>confirm(`Liberar o número ${n.id}?`)&&run('release',[n.id])}>{n.status==='reserved'?'Cancelar reserva':'Liberar número'}</button>}
    <button className="btn ghost" onClick={()=>setCur(null)}>Fechar</button></div></motion.div></motion.div>}</AnimatePresence>
  <h3>Histórico</h3>{st.history.length?<ul className="hist">{st.history.slice(0,15).map((h,i)=><li key={i}><small>{new Date(h.at).toLocaleString('pt-BR')}</small> {h.text}</li>)}</ul>:<p className="note">Nenhuma operação registrada ainda.</p>}
  <h3>Relatórios</h3><div className="row"><button className="btn ghost" onClick={()=>report('participantes',participantsCsv(st),`participantes-${day}.csv`)}>Participantes (CSV)</button><button className="btn ghost" onClick={()=>report('financeiro',financeCsv(st),`financeiro-${day}.csv`)}>Financeiro (CSV)</button></div>
  <h3>Backup e segurança</h3><p className="note">Faça backup com frequência: os dados ficam só neste navegador. O backup contém nomes e telefones dos participantes: guarde-o em local seguro e não o compartilhe. O painel bloqueia sozinho após 10 minutos sem uso.</p>
  <div className="row"><button className="btn gold" onClick={exp}><Download className="inline size-5 mr-2 -mt-1"/>Exportar backup (JSON)</button><label className="btn ghost"><Upload className="inline size-5 mr-2 -mt-1"/>Importar backup<input hidden type="file" accept="application/json,.json" onChange={e=>{imp(e.target.files?.[0]);e.target.value=''}}/></label><button className="btn ghost" onClick={async()=>{const p=prompt(`Nova senha (mínimo ${MIN_PASSWORD} caracteres):`);if(!p)return;const pb=passwordProblem(p);if(pb)return setMsg(pb);try{await changePassword(p);setMsg('Senha alterada com sucesso.')}catch(e){setMsg(errMsg(e))}}}><Lock className="inline size-5 mr-2 -mt-1"/>Trocar senha</button><button className="btn ghost" onClick={lock}><Lock className="inline size-5 mr-2 -mt-1"/>Bloquear painel</button><a className="btn ghost" href="#/"><Home className="inline size-5 mr-2 -mt-1"/>Ver página pública</a></div></main>}

export default function App(){const [h,setH]=useState(location.hash);useEffect(()=>{const f=()=>setH(location.hash);window.addEventListener('hashchange',f);return()=>window.removeEventListener('hashchange',f)},[]);return <MotionConfig reducedMotion="user">{h.startsWith('#/admin')?<Admin/>:<Public/>}</MotionConfig>}
