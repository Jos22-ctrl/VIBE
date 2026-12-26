<div align="center">

# VIBE 🇬🇹

### La red social hecha en Guatemala

**Hecho con 💙 en Guatemala, corazón del Mundo Maya**

</div>

---

## Sobre VIBE

VIBE es una red social web creada por **X21 Group**: un espacio para publicar, conversar y conectar, con identidad propia y orgullo chapín.

## Funciones

- Feed, perfiles, publicaciones y comentarios
- Likes, reposts, citas y guardados
- Mensajes y notificaciones
- Diseño adaptable a computadora, tablet y celular
- **Sydia**, un bot de prueba con respuestas por reglas

## Estado del proyecto

En desarrollo. La conexión completa con Supabase sigue en progreso y hay correcciones de seguridad pendientes, así que todavía no está lista para uso público.

## Tecnologías

React · TypeScript · Vite · Tailwind CSS · Supabase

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
2. En el SQL Editor, ejecuta `supabase/schema.sql` y luego `supabase/phase1_additions.sql`.
3. Copia `.env.example` como `.env` y completa:

```env
VITE_SUPABASE_URL=https://TU_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
```

4. Reinicia `npm run dev`.

## Créditos

| | |
|---|---|
| **Desarrollo** | X21 Group |
| **Con el apoyo de** | OpenCode |
| **Revisión de seguridad y README** | Claude, de Anthropic |
| **Origen** | Guatemala 🇬🇹 |

---

<div align="center">

**Hecho por X21 Group · Con el apoyo de OpenCode**

*Orgullosamente guatemalteco, desde el corazón del Mundo Maya*

</div>
