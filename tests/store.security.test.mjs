const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k),key:i=>[...mem.keys()][i],get length(){return mem.size}};
const S=await import(new URL('../src/store.ts',import.meta.url).href);
let pass=0,fail=0;const ok=(n,c,extra='')=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL','—',n,extra)};
const rej=async(n,f,rx)=>{try{await f();ok(n,false,'(não rejeitou)')}catch(e){ok(n,rx?rx.test(e.message):true,'→ '+e.message)}};
const clone=o=>JSON.parse(JSON.stringify(o));
const base=()=>clone(S.load());
const P={name:'Maria da Silva',phone:'(67) 99999-0000'};
const reserve=(s,ids)=>S.apply(s,ids,'reserve',P);

console.log('\n[Backup/restauração — A08]');
const good=reserve(base(),['001','002']);const goodJson=await S.backupJson(S.apply(good,['001'],'pay'));
const imp=await S.parseBackup(goodJson);
ok('backup válido é importado (2 participantes, 1 pago)',imp.numbers[0].status==='paid'&&imp.numbers[1].status==='reserved');
ok('backup exportado NÃO contém senha/config',!goodJson.includes('"config"')&&!goodJson.includes('password'));
let withPw={...good,config:{auth:{salt:'A'.repeat(24),hash:'B'.repeat(44),iter:150000}}};
ok('importar backup nunca traz config/senha',Object.keys((await S.parseBackup(JSON.stringify({...JSON.parse(goodJson),config:{password:'atacante'}}))).config).length===0);
await rej('JSON inválido',()=>S.parseBackup('{quebrado'),/JSON/);
await rej('JSON truncado',()=>S.parseBackup(goodJson.slice(0,goodJson.length/2)),/JSON/);
await rej('arquivo gigante (>512 KB)',()=>S.parseBackup('{"a":"'+'x'.repeat(600000)+'"}'),/grande/);
await rej('raiz é array',()=>S.parseBackup('[]'));await rej('raiz é null',()=>S.parseBackup('null'));
for(const[n,mut,rx]of[
 ['versão errada',b=>{b.version=2},/versão/],
 ['menos de 300 números',b=>{b.numbers.pop()},/300/],
 ['mais de 300 números',b=>{b.numbers.push({id:'301',status:'available'})},/300/],
 ['id fora do intervalo (000)',b=>{b.numbers[0].id='000'},/001/],
 ['id 301 no lugar do 300',b=>{b.numbers[299].id='301'},/300/],
 ['ids fora de ordem/duplicados',b=>{b.numbers[5].id='001'},/006/],
 ['status inválido',b=>{b.numbers[3].status='vendido'},/status/],
 ['status "__proto__"',b=>{b.numbers[3].status='__proto__'},/status/],
 ['nome como objeto',b=>{b.numbers[0].name={x:1}},/nome/],
 ['nome com <script>',b=>{b.numbers[0].name='<script>alert(1)</script>'},/nome/],
 ['nome com <img onerror>',b=>{b.numbers[0].name='<img src=x onerror=alert(1)>'},/nome/],
 ['nome vazio em número reservado',b=>{b.numbers[0].name=''},/nome/],
 ['telefone HTML',b=>{b.numbers[0].phone='<b>1</b>'},/telefone/],
 ['telefone negativo',b=>{b.numbers[0].phone='-5567999990000'},/telefone/],
 ['telefone curto',b=>{b.numbers[0].phone='123'},/telefone/],
 ['pago sem data de pagamento',b=>{delete b.numbers[0].paidAt},/pagamento/],
 ['data de pagamento inválida',b=>{b.numbers[0].paidAt='ontem'},/pagamento/],
 ['histórico não-array',b=>{b.history='x'},/Hist/],
]){await rej(n,()=>{const b=JSON.parse(goodJson);delete b.checksum;mut(b);return S.parseBackup(JSON.stringify(b))},rx)}
await rej('checksum adulterado (valor alterado sem recalcular)',()=>{const b=JSON.parse(goodJson);b.numbers[1].name='Outra Pessoa';return S.parseBackup(JSON.stringify(b))},/integridade/);
await rej('checksum com tipo errado',()=>{const b=JSON.parse(goodJson);b.checksum=123;return S.parseBackup(JSON.stringify(b))},/integridade/);
{const b=JSON.parse(goodJson);delete b.checksum;b.numbers[0].extra='lixo';b.numbers[0].__proto__x='1';b.history=[{at:'x',text:{a:1}},{at:'2026-01-01T00:00:00.000Z',text:'ok\u202Eevil'}];b.extra={a:1};
 const s=await S.parseBackup(JSON.stringify(b));
 ok('campos extras são descartados',!('extra' in s.numbers[0])&&!('extra' in s));
 ok('histórico inválido é descartado; texto higienizado (sem bidi)',s.history.length===1&&!/\u202E/.test(s.history[0].text),JSON.stringify(s.history))}
{const pol=JSON.parse('{"__proto__":{"polluted":1},"version":1}');try{S.sanitize(pol)}catch{}ok('prototype pollution não afeta Object',({}).polluted===undefined)}
ok('backup legado (sem checksum) ainda é aceito',!!(await S.parseBackup(JSON.stringify({version:1,numbers:good.numbers,history:good.history}))));

console.log('\n[localStorage adulterado/corrompido — A08/A10]');
localStorage.setItem(S.KEY,'{corrompido');
let st=S.load();ok('load() com JSON corrompido devolve base limpa sem lançar exceção',st.numbers.length===300);
const iss=S.takeLoadIssue();ok('usuário é avisado',!!iss,iss?.slice(0,70)+'…');
const keysBefore=[...mem.keys()].filter(k=>k.startsWith(S.CORRUPT_KEY)).length;
S.load();S.load();ok('cópia do conteúdo original é preservada (idempotente)',keysBefore===1&&[...mem.keys()].filter(k=>k.startsWith(S.CORRUPT_KEY)).length===1&&mem.get([...mem.keys()].find(k=>k.startsWith(S.CORRUPT_KEY)))==='{corrompido');
const evil=clone(good);evil.numbers[0].name='<img src=x onerror=alert(1)>';localStorage.setItem(S.KEY,JSON.stringify(evil));
ok('XSS plantado direto no localStorage é rejeitado no load()',S.load().numbers[0].status==='available'&&!!S.takeLoadIssue());
evil.numbers[0].name='Maria Silva';evil.config=null;localStorage.setItem(S.KEY,JSON.stringify(evil));
const lc=S.load();ok('config=null não derruba a aplicação',lc.config&&typeof lc.config==='object'&&lc.numbers[0].status==='reserved');
localStorage.removeItem(S.KEY);

console.log('\n[Regras de negócio — A04]');
await rej('reservar número já reservado',()=>reserve(good,['001']),/não está disponível/);
await rej('reservar sem nome/telefone',()=>S.apply(base(),['010'],'reserve'),/nome e telefone/);
await rej('id inválido 000',()=>reserve(base(),['000']),/inválidos/);await rej('id inválido 301',()=>reserve(base(),['301']),/inválidos/);
await rej('id não numérico',()=>reserve(base(),['abc']),/inválidos/);await rej('ids repetidos',()=>reserve(base(),['005','005']),/repetidos/);
await rej('lista vazia',()=>reserve(base(),[]),/Nenhum/);
await rej('nome gigante (100 mil caracteres)',()=>S.apply(base(),['003'],'reserve',{name:'A'.repeat(100000),phone:P.phone}),/Nome/);
await rej('nome com HTML',()=>S.apply(base(),['003'],'reserve',{name:'<b>x</b>',phone:P.phone}),/Nome/);
await rej('telefone inválido',()=>S.apply(base(),['003'],'reserve',{name:P.name,phone:'abc'}),/Telefone/);
{const s0=base();let thrown=false;try{S.apply(reserve(s0,['001']),['002','001'],'reserve',P)}catch{thrown=true}ok('operação em lote é atômica (um conflito cancela tudo)',thrown&&s0.numbers[1].status==='available')}
await rej('pagar duas vezes',()=>S.apply(S.apply(good,['001'],'pay'),['001'],'pay'),/já está pago/);
await rej('pagar sem participante',()=>S.apply(base(),['020'],'pay'),/Informe nome/);
await rej('editar número disponível',()=>S.apply(base(),['020'],'edit',P),/disponível/);
{const s=S.apply(S.apply(good,['001'],'pay'),['001'],'release');ok('liberar apaga dados pessoais',s.numbers[0].status==='available'&&!s.numbers[0].name&&!s.numbers[0].phone)}
{const s=S.apply(base(),['007'],'reserve',{name:'  José\n  D’Ávila-Neto Jr.  ',phone:'+55 (67) 99999-0000'});ok('nomes acentuados/apóstrofo aceitos e normalizados',s.numbers[6].name==='José D’Ávila-Neto Jr.',s.numbers[6].name)}
{const s=reserve(base(),['001','002','003']);ok('histórico limitado a 300 entradas',[...Array(120)].reduce(a=>S.apply(S.apply(a,['001','002','003'],'release'),['001','002','003'],'reserve',P),s).history.length===300)}
{const m=S.stats(S.apply(good,['001'],'pay'));ok('totais consistentes (1 pago, 1 reservado, 298 livres, R$ 25 / 25)',m.paid===1&&m.res===1&&m.free===298&&m.received===25&&m.pending===25)}

console.log('\n[CSV — A03]');
{const s=S.apply(base(),['001','002','003'],'reserve',{name:'Ana Silva',phone:'+55 (67) 99999-0000'});
 const bad=S.sanitize({...clone(s)});bad.numbers[0].name='=HYPERLINK("http://evil.example")';
 const c=S.participantsCsv(bad);
 ok('fórmula em nome é neutralizada com apóstrofo',c.includes('"\'=HYPERLINK'),c.split('\r\n')[1].slice(0,45));
 ok('telefone legítimo com "+" não é alterado',c.includes('"+55 (67) 99999-0000"'));
 for(const f of['=1+1','+cmd|x','-2+3','@SUM(A1)','\t=1']){const t=clone(s);t.numbers[0].name=f;ok(`CSV neutraliza ${JSON.stringify(f)}`,S.participantsCsv(t).includes(`"'${f.replace(/"/g,'""')}"`))}}

console.log('\n[Senha e bloqueio — A02/A07]');
{const t0=Date.now();const a=await S.makeAuth('senha-forte-123');const ms=Date.now()-t0;
 ok('hash PBKDF2 não contém a senha e usa salt aleatório',!JSON.stringify(a).includes('senha-forte')&&a.iter===150000&&a.salt!==(await S.makeAuth('senha-forte-123')).salt,`${ms} ms`);
 ok('senha correta confere',await S.checkPassword({auth:a},'senha-forte-123'));ok('senha errada falha',!(await S.checkPassword({auth:a},'senha-forte-124')));
 ok('senha vazia/enorme falham',!(await S.checkPassword({auth:a},''))&&!(await S.checkPassword({auth:a},'x'.repeat(5000))));
 ok('formato legado (texto puro) ainda confere para migração',await S.checkPassword({password:'abc123'},'abc123')&&!(await S.checkPassword({password:'abc123'},'abc124')));
 ok('sem config nenhuma senha confere',!(await S.checkPassword({},'')));
 ok('política: <8 caracteres rejeitado',!!S.passwordProblem('1234567')&&!S.passwordProblem('12345678'));
 const bk=await S.backupJson(S.load());ok('config com hash sobrevive ao ciclo save/load',(()=>{S.save({...S.load(),config:{auth:a}});return S.load().config.auth.hash===a.hash})());
 S.resetFails();let w=[];for(let i=0;i<8;i++)w.push(S.registerFail(1000000));
 ok('bloqueio progressivo após 5ª falha: 0,0,0,0,30,60,120,240 s',JSON.stringify(w)==='[0,0,0,0,30,60,120,240]',JSON.stringify(w));
 ok('lockRemaining reflete o bloqueio e é limitado a 15 min',S.lockRemaining(1000000)===240&&S.lockRemaining(0)<=900);
 S.resetFails();ok('resetFails zera',S.lockRemaining()===0);
 localStorage.setItem(S.LOCK_KEY,'lixo');ok('chave de bloqueio corrompida não quebra',S.lockRemaining()===0);
 localStorage.setItem(S.LOCK_KEY,JSON.stringify({fails:1,until:9e15}));ok('relógio adulterado não bloqueia por mais de 15 min',S.lockRemaining()<=900)}

console.log('\n[Higienização]');
ok('cleanText remove controle, bidi e zero-width',S.cleanText('a\u0000b\u202Ec\u200Bd\ne',50)==='a b c d e');
ok('cleanName rejeita dígitos/símbolos/emoji',!S.cleanName('João1')&&!S.cleanName('Jo<ão')&&!S.cleanName('😀 Ana')&&!!S.cleanName('Ana Lúcia'));
ok('cleanPhone aceita formatos BR e rejeita lixo',!!S.cleanPhone('(67) 99999-0000')&&!!S.cleanPhone('5567999990000')&&!S.cleanPhone('1234')&&!S.cleanPhone('67 9999-0000; rm -rf'));
console.log(`\nRESULTADO: ${pass} aprovados, ${fail} reprovados`);process.exit(fail?1:0)
