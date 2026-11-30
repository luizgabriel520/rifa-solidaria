// Única camada de acesso ao LocalStorage + regras de negócio + validação de dados.
// IMPORTANTE: tudo aqui roda no navegador. Nada disto impede um usuário com acesso ao
// DevTools de alterar os próprios dados locais; a validação protege contra dados
// corrompidos, backups adulterados e entradas maliciosas, não contra o dono do navegador.

export type Status='available'|'reserved'|'paid';
export interface Num{id:string;status:Status;name?:string;phone?:string;createdAt?:string;paidAt?:string}
export interface Log{at:string;text:string}
export interface Auth{salt:string;hash:string;iter:number}
export interface Config{auth?:Auth;password?:string} // `password` = formato legado (texto puro), migrado no 1º login
export interface State{version:1;numbers:Num[];config:Config;history:Log[]}
export type Person={name:string;phone:string};
export type Op='reserve'|'pay'|'release'|'edit';

export const PRICE=25,TOTAL=300,KEY='rifa-solidaria:v1',LOCK_KEY=KEY+':lock',CORRUPT_KEY=KEY+':corrupt';
export const WHATSAPP='5567993230019'; // ATENÇÃO: confirmar com o organizador
export const MAX_NAME=80,MAX_PHONE=20,MAX_BACKUP_BYTES=512*1024,MAX_HISTORY=300,MIN_PASSWORD=8,MAX_PASSWORD=128;
const PBKDF2_ITER=150000;
const pad=(i:number)=>String(i).padStart(3,'0');
const STATUS:Status[]=['available','reserved','paid'];

/* ---------- Sanitização / validação de campos ---------- */
// remove caracteres de controle, de largura zero e de inversão bidirecional (usados em spoofing)
const CTRL=/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
export const cleanText=(v:unknown,max:number):string=>typeof v==='string'?v.replace(CTRL,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
export function cleanName(v:unknown):string{
 if(typeof v!=='string'||v.length>MAX_NAME*2)return '';
 const s=cleanText(v,MAX_NAME+1);
 return s.length>=2&&s.length<=MAX_NAME&&/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(s)?s:'';
}
export function cleanPhone(v:unknown):string{
 const s=cleanText(v,MAX_PHONE+1);
 if(!s||s.length>MAX_PHONE||!/^(\+|\()?\d[\d\s()-]*$/.test(s))return '';
 const d=s.replace(/\D/g,'').length;
 return d>=10&&d<=13?s:'';
}
export const isId=(v:unknown):v is string=>typeof v==='string'&&/^\d{3}$/.test(v)&&+v>=1&&+v<=TOTAL;
const isoOrUndef=(v:unknown):string|undefined=>typeof v==='string'&&v.length<=30&&/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v)&&!isNaN(Date.parse(v))?v:undefined;
export const errMsg=(e:unknown):string=>e instanceof Error&&e.name==='Error'?e.message:'Erro inesperado. Tente novamente.';

/* ---------- Reconstrução estrita do estado (nunca confia no formato recebido) ---------- */
function sanitizeNumbers(raw:unknown):Num[]{
 if(!Array.isArray(raw)||raw.length!==TOTAL)throw new Error(`A lista deve ter exatamente ${TOTAL} números.`);
 return raw.map((n:any,i:number):Num=>{
  const id=pad(i+1);
  if(!n||typeof n!=='object'||n.id!==id)throw new Error(`Número ${id}: identificador inválido ou fora de ordem.`);
  if(!STATUS.includes(n.status))throw new Error(`Número ${id}: status inválido.`);
  if(n.status==='available')return{id,status:'available'};
  const name=cleanName(n.name),phone=cleanPhone(n.phone);
  if(!name)throw new Error(`Número ${id}: nome do participante inválido.`);
  if(!phone)throw new Error(`Número ${id}: telefone do participante inválido.`);
  const o:Num={id,status:n.status,name,phone};
  const c=isoOrUndef(n.createdAt);if(c)o.createdAt=c;
  if(n.status==='paid'){const p=isoOrUndef(n.paidAt);if(!p)throw new Error(`Número ${id}: data de pagamento inválida.`);o.paidAt=p}
  return o});
}
function sanitizeHistory(raw:unknown):Log[]{
 if(raw===undefined)return [];
 if(!Array.isArray(raw))throw new Error('Histórico inválido.');
 return raw.slice(0,MAX_HISTORY).flatMap((h:any)=>{const at=isoOrUndef(h?.at),text=cleanText(h?.text,200);return at&&text?[{at,text}]:[]});
}
function sanitizeConfig(c:any):Config{
 const out:Config={};
 if(c&&typeof c==='object'){
  const a=c.auth;
  if(a&&typeof a==='object'&&typeof a.salt==='string'&&typeof a.hash==='string'&&/^[A-Za-z0-9+/=]{16,64}$/.test(a.salt)&&/^[A-Za-z0-9+/=]{32,100}$/.test(a.hash)&&Number.isInteger(a.iter)&&a.iter>=10000&&a.iter<=1000000)out.auth={salt:a.salt,hash:a.hash,iter:a.iter};
  if(!out.auth&&typeof c.password==='string'&&c.password.length>0&&c.password.length<=200)out.password=c.password;
 }
 return out;
}
export function sanitize(raw:any):State{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.version!==1)throw new Error('Estrutura inválida ou versão não suportada.');
 return{version:1,numbers:sanitizeNumbers(raw.numbers),config:sanitizeConfig(raw.config),history:sanitizeHistory(raw.history)};
}

/* ---------- Persistência ---------- */
const fresh=():State=>({version:1,numbers:Array.from({length:TOTAL},(_,i)=>({id:pad(i+1),status:'available' as Status})),config:{},history:[]});
let issue:string|null=null;
export const takeLoadIssue=():string|null=>{const i=issue;issue=null;return i};
const h32=(s:string)=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)};
export function load():State{
 let raw:string|null;
 try{raw=localStorage.getItem(KEY)}catch{issue='O navegador bloqueou o armazenamento local: os dados não serão salvos.';return fresh()}
 if(raw===null)return fresh();
 try{
  if(raw.length>MAX_BACKUP_BYTES*2)throw new Error('Dados locais grandes demais.');
  return sanitize(JSON.parse(raw));
 }catch(e){
  // Nunca descarta dados em silêncio: guarda uma cópia do conteúdo inválido antes que seja sobrescrito.
  try{localStorage.setItem(`${CORRUPT_KEY}:${raw.length}:${h32(raw)}`,raw)}catch{}
  issue=`Os dados salvos neste navegador estavam inválidos ou foram alterados e não foram carregados (${errMsg(e)}) Uma cópia do conteúdo original foi preservada no armazenamento do navegador. Se você tem um backup, importe-o.`;
  return fresh();
 }
}
export function save(s:State){
 try{localStorage.setItem(KEY,JSON.stringify(s))}
 catch{throw new Error('Não foi possível salvar neste navegador (armazenamento cheio ou bloqueado). Exporte um backup.')}
}
export const logEvent=(s:State,text:string):State=>({...s,history:[{at:new Date().toISOString(),text:cleanText(text,200)},...s.history].slice(0,MAX_HISTORY)});

/* ---------- Senha local (PBKDF2) e limitação de tentativas ---------- */
// LIMITAÇÃO: a senha é verificada no próprio navegador. Quem abre o DevTools consegue
// contornar a tela de login. Serve para impedir acesso casual, não é autenticação de servidor.
const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b));
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const eq=(a:string,b:string)=>{let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0};
async function derive(pw:string,salt:BufferSource,iter:number){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,256));
}
export const passwordProblem=(pw:string):string|null=>pw.length<MIN_PASSWORD?`Use ao menos ${MIN_PASSWORD} caracteres.`:pw.length>MAX_PASSWORD?`Use no máximo ${MAX_PASSWORD} caracteres.`:null;
export async function makeAuth(pw:string):Promise<Auth>{
 if(pw.length>MAX_PASSWORD)throw new Error('Senha longa demais.');
 const salt=crypto.getRandomValues(new Uint8Array(16));
 return{salt:b64(salt),hash:b64(await derive(pw,salt,PBKDF2_ITER)),iter:PBKDF2_ITER};
}
export async function checkPassword(c:Config,pw:string):Promise<boolean>{
 if(pw.length>MAX_PASSWORD)return false;
 if(c.auth)return eq(b64(await derive(pw,unb64(c.auth.salt),c.auth.iter)),c.auth.hash);
 if(c.password!==undefined)return eq(pw,c.password);
 return false;
}
interface Lock{fails:number;until:number}
const readLock=():Lock=>{try{const l=JSON.parse(localStorage.getItem(LOCK_KEY)||'null');if(l&&Number.isFinite(l.fails)&&Number.isFinite(l.until))return{fails:Math.max(0,Math.min(1000,Math.trunc(l.fails))),until:+l.until}}catch{}return{fails:0,until:0}};
export const lockRemaining=(now=Date.now()):number=>Math.min(900,Math.max(0,Math.ceil((readLock().until-now)/1000)));
export function registerFail(now=Date.now()):number{
 const fails=readLock().fails+1;
 const wait=fails<5?0:Math.min(900,30*2**(fails-5)); // a partir da 5ª falha: 30s, 60s, 120s... (máx. 15 min)
 try{localStorage.setItem(LOCK_KEY,JSON.stringify({fails,until:wait?now+wait*1000:0}))}catch{}
 return wait;
}
export const resetFails=()=>{try{localStorage.removeItem(LOCK_KEY)}catch{}};

/* ---------- Regras de negócio ---------- */
const LOG:Record<Op,string>={reserve:'Reserva criada',pay:'Pagamento confirmado',release:'Número liberado',edit:'Participante editado'};
export function apply(s:State,ids:string[],op:Op,p?:Person):State{
 if(!Array.isArray(ids)||!ids.length)throw new Error('Nenhum número informado.');
 if(new Set(ids).size!==ids.length||!ids.every(isId))throw new Error(`Números inválidos ou repetidos (use 001 a ${TOTAL}).`);
 let person:Person|undefined;
 if(p){
  const name=cleanName(p.name),phone=cleanPhone(p.phone);
  if(!name)throw new Error(`Nome inválido: use apenas letras (2 a ${MAX_NAME} caracteres).`);
  if(!phone)throw new Error('Telefone inválido: informe DDD + número.');
  person={name,phone};
 }
 if((op==='reserve'||op==='edit')&&!person)throw new Error('Informe nome e telefone.');
 const now=new Date().toISOString();
 const numbers=s.numbers.map((n):Num=>{if(!ids.includes(n.id))return n;
  if(op==='release')return{id:n.id,status:'available'};
  if(op==='edit'){if(n.status==='available')throw new Error('Número disponível não tem participante.');return{...n,...person}}
  if(op==='pay'){if(n.status==='paid')throw new Error(`O número ${n.id} já está pago.`);if(!person&&!n.name)throw new Error('Informe nome e telefone antes de confirmar o pagamento.');return{...n,...person,status:'paid',createdAt:n.createdAt||now,paidAt:now}}
  if(n.status!=='available')throw new Error(`O número ${n.id} não está disponível.`);
  return{...n,...person,status:'reserved',createdAt:now}});
 const history=[...ids.map(i=>({at:now,text:`${LOG[op]} — nº ${i}${person?` (${person.name})`:''}`})),...s.history].slice(0,MAX_HISTORY);
 return{...s,numbers,history};
}
export const stats=(s:State)=>{const c=(t:Status)=>s.numbers.filter(n=>n.status===t).length;const paid=c('paid'),res=c('reserved');return{paid,res,free:TOTAL-paid-res,received:paid*PRICE,pending:res*PRICE}};
export const brl=(v:number)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

/* ---------- Exportação CSV (com proteção contra injeção de fórmulas) ---------- */
const FORMULA=/^[=+\-@\t\r]/,PHONELIKE=/^(\+|\()?\d[\d\s()-]*$/;
const csvCell=(v:unknown)=>{let t=String(v??'');if(FORMULA.test(t)&&!PHONELIKE.test(t))t="'"+t;return `"${t.replace(/"/g,'""')}"`};
const csv=(rows:unknown[][])=>'\uFEFF'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
export function participantsCsv(s:State){const m=new Map<string,Num[]>();s.numbers.filter(n=>n.status!=='available').forEach(n=>{const k=`${n.name}|${n.phone}`;m.set(k,[...(m.get(k)||[]),n])});
 return csv([['Nome','Telefone','Números','Quantidade','Pagos','Valor pago','Valor pendente'],...[...m.values()].map(l=>{const p=l.filter(n=>n.status==='paid').length;return[l[0].name,l[0].phone,l.map(n=>n.id).join(' '),l.length,p,p*PRICE,(l.length-p)*PRICE]})])}
export function financeCsv(s:State){return csv([['Número','Status','Nome','Telefone','Valor','Cadastro','Pagamento'],...s.numbers.filter(n=>n.status!=='available').map(n=>[n.id,n.status==='paid'?'Pago':'Reservado',n.name,n.phone,PRICE,n.createdAt,n.paidAt])])}

/* ---------- Backup JSON (sem senha, com verificação de integridade) ---------- */
// O checksum detecta arquivo truncado/corrompido/editado à mão. NÃO impede adulteração
// intencional (quem edita também pode recalcular o hash): não há como garantir isso sem servidor.
async function sha256(t:string){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('')}
const canon=(s:State)=>JSON.stringify({n:s.numbers.map(n=>[n.id,n.status,n.name||'',n.phone||'',n.createdAt||'',n.paidAt||'']),h:s.history.map(h=>[h.at,h.text])});
export async function backupJson(s:State):Promise<string>{
 return JSON.stringify({version:1,exportedAt:new Date().toISOString(),numbers:s.numbers,history:s.history,checksum:await sha256(canon(s))},null,2);
}
export async function parseBackup(text:string):Promise<State>{
 if(typeof text!=='string'||text.length>MAX_BACKUP_BYTES)throw new Error('Arquivo grande demais (limite de 512 KB).');
 let raw:any;try{raw=JSON.parse(text)}catch{throw new Error('O arquivo não é um JSON válido.')}
 const s=sanitize(raw);
 if(raw.checksum!==undefined&&(typeof raw.checksum!=='string'||raw.checksum!==await sha256(canon(s))))throw new Error('Backup alterado ou corrompido (falha na verificação de integridade).');
 return{...s,config:{}}; // a senha/configuração do painel NUNCA vem de um backup
}
