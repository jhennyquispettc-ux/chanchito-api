# Chanchito API

Backend de Chanchito AI con Node 24, TypeScript, Express, JWT y PostgreSQL (`pg`).

Node 24 ejecuta los `.ts` directamente (quita los tipos al cargar), así que no hay paso de compilación. TypeScript (`tsc`) solo se usa para revisar los tipos.

## Instalar y correr

Crear en PostgreSQL el usuario `chanchito` (clave `chanchito123`) y la base `chanchito`. Copiar `.env.example` a `.env` y luego:

```
npm install
npm start
```

Para revisar los tipos sin ejecutar nada:

```
npm run check
```

Corre en `http://localhost:3000` (o `PORT`). Las tablas se crean solas al arrancar. `.env` tiene `DATABASE_URL` y `JWT_SECRET`.

## Estructura

```
src/
  index.ts        arranque y rutas
  db.ts           conexión, consultar y creación de tablas
  auth.ts         registro, login y verificarToken
  tipos.ts        interfaces de las filas y de la IA
  rutas/*.ts      un router por recurso
  ia/interprete.ts  frase a monto y categoría
  ia/asesor.ts    asesor difuso (Mamdani)
```

## Endpoints

Todas las rutas, menos `/auth`, piden `Authorization: Bearer <token>`. Los errores llegan como `{ "error": "mensaje" }`.

Cada persona tiene su cuenta (participante). Dos cuentas se vinculan con un código y forman una pareja que comparte categorías, objetivos, presupuesto y movimientos; cada uno solo edita o elimina sus propios movimientos.

| Método | Ruta | Body / query |
|---|---|---|
| POST | /auth/registro | usuario, clave, nombre, color |
| POST | /auth/login | usuario, clave |
| GET | /participantes | |
| GET | /participantes/total | |
| PUT | /participantes/:id | nombre, color, accesorios (solo mi perfil) |
| POST | /pareja/codigo | |
| POST | /pareja/vincular | codigo |
| POST | /pareja/desvincular | |
| GET | /categorias | ?esIngreso=0\|1 |
| POST | /categorias | nombreCategoria, esIngreso, icono, palabrasClave |
| PUT | /categorias/:id | nombreCategoria, esIngreso, icono, palabrasClave |
| DELETE | /categorias/:id | |
| GET | /movimientos | ?esIngreso=0\|1 |
| GET | /movimientos/ahorro | |
| POST | /movimientos | idCategoria, esIngreso, monto, descripcion, fecha, idGastoFijo |
| PUT | /movimientos/:id | igual que POST (solo mis movimientos) |
| DELETE | /movimientos/:id | (solo mis movimientos) |
| GET | /objetivos/activo | |
| GET | /objetivos/completados | |
| POST | /objetivos | descripcion, montoObjetivo, aporteMensual, icono, fechaInicio |
| PUT | /objetivos/:id | igual que POST |
| DELETE | /objetivos/:id | |
| POST | /objetivos/completar | movimiento |
| GET | /estadisticas/primera-fecha | |
| GET | /estadisticas/resumen | ?desde&idParticipante |
| GET | /estadisticas/periodos | ?desde&idParticipante&agruparPorDia=0\|1 |
| GET | /estadisticas/categorias | ?desde&idParticipante |
| GET | /estadisticas/filtrados | ?desde&hasta&esIngreso&idParticipante&idsCategoria=1,2 |
| GET | /presupuesto/vigente | ?anio&mes |
| POST | /ia/interpretar | frase |
| POST | /ia/asesor | presupuesto, gastado, monto, necesidad, dia, diasMes |
