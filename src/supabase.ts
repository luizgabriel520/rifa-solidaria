// Acesso ao Supabase via REST (sem dependências). A chave "publishable" é pública por design;
// quem protege os dados é o RLS do banco (só o e-mail do administrador lê/grava nomes e telefones).
import type {Num} from './store';
const URL_='https://qvjyqmdmgmheggoxmzyb.supabase.co';
const KEY_='sb_publishable_e_s36FuKe-_wL7iFM12i-Q_FQ8KosZo';
let token:string|null=null; // só em memória: ao recarregar a página é preciso entrar de novo
const hdr=(auth?:boolean):Record<string,string>=>({apikey:KEY_,'Content-Type':'application/json',Authorization:`Bearer ${auth&&token?token:KEY_}`});
async function call(path:string,init:RequestInit,fail:string){
 let r:Response;try{r=await fetch(URL_+path,init)}catch{throw new Error('Sem conexão com o servidor. Verifique a internet.')}
 if(!r.ok)throw new Error(fail);
 return r.status===204?null:r.json();
}
export async function signIn(email:string,password:string){
 const d=await call('/auth/v1/token?grant_type=password',{method:'POST',headers:hdr(),body:JSON.stringify({email,password})},'E-mail ou senha incorretos.');
 token=d.access_token;
}
export const signOut=()=>{token=null};
export async function changePassword(password:string){
 await call('/auth/v1/user',{method:'PUT',headers:hdr(true),body:JSON.stringify({password})},'Não foi possível alterar a senha. Entre novamente e tente de novo.');
}
export async function fetchPublic():Promise<{id:string;status:string}[]>{
 return call('/rest/v1/rpc/public_numbers',{method:'POST',headers:hdr(),body:'{}'},'Falha ao carregar os números.');
}
const iso=(v:unknown)=>typeof v==='string'?new Date(v).toISOString():undefined;
export async function pullNumbers():Promise<Num[]>{
 const rows=await call('/rest/v1/raffle_numbers?select=*&order=id',{headers:hdr(true)},'Falha ao carregar os dados do servidor.');
 return rows.map((r:any):Num=>r.status==='available'?{id:r.id,status:'available'}:{id:r.id,status:r.status,name:r.name,phone:r.phone,createdAt:iso(r.created_at),paidAt:iso(r.paid_at)});
}
export async function pushNumbers(nums:Num[]){
 const body=nums.map(n=>({id:n.id,status:n.status,name:n.name??null,phone:n.phone??null,created_at:n.createdAt??null,paid_at:n.paidAt??null}));
 await call('/rest/v1/raffle_numbers?on_conflict=id',{method:'POST',headers:{...hdr(true),Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(body)},'Falha ao salvar no servidor.');
}
