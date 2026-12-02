# Continuar desde aquí

Para retomar, abre esta carpeta, inicia un chat y escribe: **«continúa»**.

## Qué es
Un sistema donde muchos negocios organizan su amigo secreto. Cada negocio paga por su evento. Se quiere vender **este diciembre de 2026**.

Nace de una app ya terminada para un solo negocio: `../ikoo-navideño`, commit `5163c03`. Esa app sigue funcionando y no se toca.

## Decidido por el dueño
1. Se vende este diciembre.
2. Se paga **al momento de sortear**.
3. Los trabajadores entran con un **enlace de invitación** y se registran.
4. Es para **cualquier país**: no se pide DNI. Cada persona entra con un **código** (el de trabajador o uno inventado) y una **clave** de 6 números.

## Propuesto, falta confirmar
| Tema | Propuesta | Motivo |
|---|---|---|
| Qué se paga exactamente | Ver el borrador **y** publicar | Si ver las parejas fuera gratis, podrían copiarlas y no pagar |
| Forma de pago inicial | Yape o transferencia; el dueño la aprueba. **En duda:** Yape solo sirve en Perú | No hay que esperar a una pasarela |
| Precio | Gratis hasta 5, S/ 49 hasta 30, S/ 99 hasta 100 | Hipótesis sin validar |
| Personas por ronda | 4 como mínimo | Con 2 o 3 se deduce quién regala |
| Nombre, dominio y servidor | Por definir | El servidor actual es compartido y tiene poco espacio |

## Hecho
- **Separación entre negocios dentro de PostgreSQL.** Sin abrir un evento no se lee ni escribe nada. Una fila no puede apuntar a otro evento.
- Cuentas de organizador, negocios, eventos y código de invitación.
- Tablas de participantes, regalos, reglas, borrador, sorteo y premios.
- Algoritmo del sorteo y tratamiento de imágenes, copiados del proyecto anterior.

- **Etapa 1, Entrada (solo el servidor).** Direcciones web, todas bajo `/api/`:
  - Cualquiera: `session`, `invitation`.
  - Organizador: `organizer/register`, `login`, `logout`, `state`, `reset-pin`.
  - Participante: `participant/register`, `login`, `logout`, `state`, `change-pin`.

Todavía **no hay pantallas**.

### Cómo funciona la entrada
- Al registrarse un negocio se crean juntos su cuenta, su negocio y un evento. Si algo falla, no queda nada.
- El organizador ve su evento más nuevo. Elegir entre varios eventos queda para después.
- No se aceptan claves fáciles: repetidas, seguidas o que sean parte del código.
- El código acepta letras de cualquier idioma, números, punto y guion, hasta 30. Las mayúsculas y los espacios no importan.
- Cinco fallos seguidos: espera de 15 minutos. Luego 30. Luego siempre 60. Vale también para la contraseña del organizador.
- Acertar o reiniciar la clave borra la cuenta de fallos.
- Reiniciar da una clave temporal que el organizador entrega a la persona. Cierra sus sesiones abiertas.
- `change-pin` devuelve el error en vez de lanzarlo. Si lo lanzara, se perdería la cuenta del fallo.

## Qué sigue, en orden
1. ~~**Entrada.**~~ Hecha.
2. **Inscritos y regalos.** Aprobar o rechazar; abrir o cerrar inscripciones; datos del evento; de 1 a 3 regalos, con enlace, monto e imagen. Quien tenga clave temporal no debe poder hacer nada hasta cambiarla (`must_change_pin` ya lo avisa, falta impedirlo).
3. **Sorteo.** Reglas, borrador y publicación por rondas. Las parejas publicadas no cambian.
4. **Pago.** Pedido, comprobante, aprobación del dueño y bloqueo del borrador mientras no se pague. Aprobar dos veces no debe cobrar ni activar dos veces.
5. **Pantallas.** Adaptar `../ikoo-navideño/frontend`.
6. **Panel del dueño.** Negocios, pagos y soporte, sin ver parejas.
7. **Publicar.** Servidor propio, copias fuera de él, imágenes privadas, términos y privacidad. Limitar en Nginx los registros por minuto, porque la app no guarda IP. Comprobar que el usuario de la base no sea superusuario ni tenga BYPASSRLS.
8. **Después de diciembre.** Pasarela de pago, factura, correos, premios y otras fechas.

Los premios y nominaciones pueden esperar a la etapa 8 si falta tiempo.

## Falta para vender en otros países
- **Moneda:** el monto no dice de qué moneda es. Elegirla por evento antes de hacer los regalos.
- **Pago:** una pasarela que cobre desde otros países.
- **Hora e idioma:** todo usa la hora de Lima y solo español.
- **Factura:** `tax_id` solo admite 11 caracteres, como el RUC.

## Reglas que se conservan de la app anterior
- Una ronda es un solo círculo: cada persona da y recibe una vez.
- «No deben tocarse» vale en ambos sentidos. «Debe regalarle a» va en un sentido.
- Solo entran al sorteo los aprobados con 3 regalos. La lista se bloquea al publicar.
- Cambiar una regla descarta el borrador.
- Nominar es votar: un voto definitivo por persona y categoría.

## Glosario
- **Negocio:** cliente de la plataforma. **Evento:** celebración de un negocio; es lo que se paga y lo que se mantiene separado.
- **Organizador:** cuenta de un negocio. **Dueño:** administra la plataforma (`is_staff`).
- **Participante:** persona inscrita en un evento. El mismo código puede estar en varios eventos.
- **Clave:** 6 números con los que entra un participante. **Clave temporal:** la que da el organizador al reiniciar.
- **Borrador:** ronda sin publicar. **Ronda:** círculo de personas que aún no tenían amigo secreto.

## Registro
### 2026-12-02 · Creación
- Proyecto nuevo en vez de convertir el anterior, porque aquel ya tiene personas reales.
- PostgreSQL local propio en `.pgdata`, puerto 55432. El usuario de la app no es superusuario a propósito: un superusuario ignora los candados.
- Pruebas de separación escritas antes que los modelos y vistas fallar.
- Se quitaron 9 protecciones a propósito, una por una: las pruebas detectaron las 9.
- La migración de candados se aplicó, se revirtió y se volvió a aplicar.

### 2026-12-02 · Etapa 1, Entrada
- Se arregló `requirements-quality.txt`: apuntaba a un archivo que no existe.
- Se quitó `slug` de los negocios: nadie lo usaba.
- Un solo límite de intentos para contraseñas y claves. Un correo o DNI desconocido responde igual que una clave mala y tarda lo mismo.
- Prueba con 12 intentos al mismo tiempo: solo se revisan 5. Sin el bloqueo de fila se revisaban los 12.
- Calidad: pasan las 98 pruebas y ejecutan todo el código. Ninguna función es demasiado compleja (CRAP máximo 8) y no hay código repetido.
- Errores puestos a propósito: el programa (mutator) puso 44 y las pruebas vieron 42; los otros 2 ya se resolvieron. A mano se quitaron 20 protecciones y las pruebas vieron las 20.
- Recorrido completo en un servidor real con base vacía: registro, invitación, inscripción, reinicio y sesión cerrada.

### 2026-12-02 · Código en vez de DNI
- El dueño decidió vender en cualquier país, así que se cambió el DNI por un código. Las pruebas se cambiaron primero y se vieron fallar.
- Se guarda de una sola forma, para que «emp-1» y « EMP - 1» sean la misma persona.
