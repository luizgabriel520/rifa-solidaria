# Rifa Solidária — Sr. Orlando Cuevas

Site da rifa (React + Vite + Tailwind). Aplicação 100% frontend, sem backend.

## Rodar localmente
    npm install
    npm run dev

## Publicar (Netlify)
Build: `npm run build` → pasta `dist`. O `netlify.toml` configura o build e o arquivo
`public/_headers` aplica os cabeçalhos de segurança (CSP, HSTS, anti-clickjacking etc.).

## Antes de publicar
1. Rode `npm install` e **comite o `package-lock.json`** (build reproduzível).
2. Rode `npm audit --omit=dev` e corrija o que for apontado.
3. Confirme o número de WhatsApp em `src/store.ts`.

## Painel admin
Acesso apenas pelo endereço direto: `/#/admin` (sem botão na página inicial).
Senha local (mínimo 8 caracteres), com bloqueio progressivo após 5 erros e bloqueio por inatividade.
**Limitação:** a proteção é só no navegador. Os dados ficam no localStorage de quem usa o painel;
faça backup (JSON) com frequência e guarde-o em local seguro (contém nomes e telefones).
