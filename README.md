# VIBE

Red social web (estilo X/Twitter, identidad propia) construida con **React + TypeScript + Vite + Tailwind CSS**.

## Estado actual

- ✅ UI funcional y responsive (desktop/tablet/móvil)
- ✅ Feed, perfiles, posts, comentarios, repost/quote, likes, guardados, notificaciones, mensajes, ajustes
- ✅ Bot de prueba **@Sydia** (respuestas por reglas, marcado como cuenta automatizada)
- ✅ Datos persistentes en local (demo) con capa de servicios desacoplada
- ✅ Base preparada para **Supabase** (cliente + schema SQL + auth)
- 🚧 Migración completa de lectura/escritura a Supabase (en progreso)

## Ejecutar local

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Conectar Supabase (backend real)

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En Supabase SQL Editor ejecuta `supabase/schema.sql`.
3. Crea un archivo `.env` en la raíz (puedes copiar `.env.example`):

```env
VITE_SUPABASE_URL=https://TU_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
```

4. Reinicia `npm run dev`.

Cuando las variables están presentes, VIBE activa el modo Supabase (auth real). El schema incluye tablas para perfiles, posts, comentarios, likes, follows, mensajes, notificaciones y settings + RLS base.

## Estructura

```text
src/
  components/
  hooks/
  layouts/
  lib/          # db local, supabase client, utils
  modules/
    auth/ feed/ posts/ profiles/ explore/ messaging/ notifications/ settings/ bots/
  services/     # capa desacoplada (lista para backend real)
  types/
supabase/
  schema.sql
```

## Notas

- Sin posts artificiales: la base inicia limpia (solo la cuenta bot Sydia).
- No se exponen claves privadas (solo anon key en `.env`, ignorado por git).
- FuelGT: no integrado; se dejó preparada la arquitectura para cuentas automatizadas.
