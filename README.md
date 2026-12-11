# RadioEnlace · Control de Horas Extras

Aplicación web para que los técnicos registren sus horas extras y los administradores las revisen, resuman y exporten a CSV.

- **Frontend**: Vite y JavaScript sin framework (`index.html`, `src/`).
- **Datos y acceso**: Supabase. Tablas `perfiles` y `registros_horas_extras`, y las Edge Functions `iniciar-sesion`, `cambiar-clave`, `crear-tecnico`, `actualizar-area-tecnico` y `procesar-alertas-horas`. Las funciones y las reglas de acceso viven en Supabase, no en este repositorio.
- **Publicación**: GitHub Pages, con el flujo `.github/workflows/deploy.yml`, cada vez que se sube algo a `main`.

## Primer uso

Requiere Node 22.

```
npm install
copy .env.example .env    # y rellena las dos variables con los datos del proyecto de Supabase
npm run dev
```

La aplicación queda en <http://localhost:5173/control-horas-extras/>.

## Variables

| Variable | Uso |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clave pública (anon) de Supabase |

En GitHub se configuran como secretos del repositorio con el mismo nombre. El archivo `.env` no se sube: está en `.gitignore`.

## Ramas

- `main`: lo que está publicado. Cada push a `main` publica la web.
- `Caro`: rama de trabajo para las mejoras. Se pasa a `main` cuando esté revisada.
- `gh-pages`: versión compilada. No se edita a mano.
