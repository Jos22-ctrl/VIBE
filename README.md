VIBE es una red social web creada por **X21 Group**: un espacio para publicar, conversar y conectar, con identidad propia y orgullo chapín.

## Funciones

- Feed, perfiles, publicaciones y comentarios
- Likes, reposts, citas y guardados
- Mensajes y notificaciones
- Diseño adaptable a computadora, tablet y celular
- **Sydia**, un bot de prueba con respuestas por reglas

## Estado del proyecto

En desarrollo. La conexión completa con Supabase sigue en progreso, así que todavía no está lista para uso público.

## Tecnologías

React • TypeScript • Vite • Tailwind CSS • Supabase

## Instalación

```bash
git clone https://github.com/Jos22-ctrl/VIBE.git
cd VIBE
npm install
npm run dev
```

Sin configurar nada, funciona en modo demo local.

### Conectar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En el SQL Editor, ejecuta los SQL **en este orden**:
   1. `supabase/schema.sql`
   2. `supabase/phase1_additions.sql`
   3. `supabase/security_fixes.sql`
   4. `supabase/support_tickets.sql`
   5. `supabase/login_support.sql`
   6. `supabase/settings_safety.sql`
   7. `supabase/fixes_2.sql`

   > Si repites/reescribes un SQL viejo, vuelve a correr todos los posteriores en ese mismo orden (los fixes dependen del estado dejado por los anteriores).

3. Despliega la Edge Function de login por usuario (usa la service role **solo** en el servidor de Supabase, nunca en `VITE_`):
   ```bash
   supabase login
   supabase link --project-ref TU_PROJECT_REF
   supabase functions deploy login-handle
   ```
   La función usa `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` (disponibles en el entorno de Edge Functions de Supabase).

4. Copia `.env.example` como `.env` y completa:

```env
VITE_SUPABASE_URL=https://TU_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
```

5. Reinicia `npm run dev`.

## Créditos

| | |
|---|---|
| **Desarrollo** | X21 Group |
| **Con el apoyo de** | OpenCode |
| **Revisión de seguridad y README** | Claude, de Anthropic |
| **Origen** | Guatemala |

## Licencia

Este proyecto está bajo la licencia [MIT](./LICENSE). © 2026 X21.

---

<div align="center">

**Hecho por X21 Group · Con el apoyo de OpenCode**

*Orgullosamente guatemalteco, desde el corazón del Mundo Maya*

</div>
