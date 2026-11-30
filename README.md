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

## Painel admin (Supabase)
Acesso pelo endereço direto: `/#/admin` (sem botão na página inicial). Login com e-mail e senha (Supabase Auth).
Os números ficam no Supabase (projeto `rifa-solidaria`): a página pública mostra só o status de cada número
(disponível, reservado, vendido) e atualiza sozinha a cada 20s; nomes e telefones só o administrador acessa (RLS).
**Importante:** a Netlify precisa rodar o build (`npm run build`), então publique pelo Git, não pela pasta `dist` antiga.
