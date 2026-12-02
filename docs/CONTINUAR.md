# Continuar desde aquí

Para retomar, abre esta carpeta, inicia un chat y escribe: **«continúa»**.

## Qué es
Un sistema donde muchos negocios organizan su amigo secreto. Cada negocio paga por su evento. Se quiere vender **este diciembre de 2026**.

Nace de una app ya terminada para un solo negocio: `../ikoo-navideño`, commit `5163c03`. Esa app sigue funcionando y no se toca.

## Decidido por el dueño
1. Se vende este diciembre.
2. Se paga **al momento de sortear**.
3. Los trabajadores entran con un **enlace de invitación** y se registran.

## Propuesto, falta confirmar
| Tema | Propuesta | Motivo |
|---|---|---|
| Qué se paga exactamente | Ver el borrador **y** publicar | Si ver las parejas fuera gratis, podrían copiarlas y no pagar |
| Forma de pago inicial | Yape o transferencia; el dueño la aprueba | No hay que esperar a una pasarela |
| Precio | Gratis hasta 5, S/ 49 hasta 30, S/ 99 hasta 100 | Hipótesis sin validar |
| Cómo vuelve a entrar un trabajador | DNI y una clave de 6 números que él elige | El DNI solo no es seguro, y enviar mensajes cuesta |
| Personas por ronda | 4 como mínimo | Con 2 o 3 se deduce quién regala |
| Nombre, dominio y servidor | Por definir | El servidor actual es compartido y tiene poco espacio |

## Hecho
- **Separación entre negocios dentro de PostgreSQL.** Sin abrir un evento no se lee ni escribe nada. Una fila no puede apuntar a otro evento.
- Cuentas de organizador, negocios, eventos y código de invitación.
- Tablas de participantes, regalos, reglas, borrador, sorteo y premios.
- Algoritmo del sorteo y tratamiento de imágenes, copiados del proyecto anterior.

Todavía **no hay pantallas ni direcciones web**.

## Qué sigue, en orden
1. **Entrada.** Registro del negocio; enlace de invitación; registro del trabajador; clave con límite de intentos; el organizador puede reiniciarla.
2. **Inscritos y regalos.** Aprobar o rechazar; de 1 a 3 regalos, con enlace, monto e imagen.
3. **Sorteo.** Reglas, borrador y publicación por rondas. Las parejas publicadas no cambian.
4. **Pago.** Pedido, comprobante, aprobación del dueño y bloqueo del borrador mientras no se pague. Aprobar dos veces no debe cobrar ni activar dos veces.
5. **Pantallas.** Adaptar `../ikoo-navideño/frontend`.
6. **Panel del dueño.** Negocios, pagos y soporte, sin ver parejas.
7. **Publicar.** Servidor propio, copias fuera de él, imágenes privadas, términos y privacidad. Comprobar que el usuario de la base no sea superusuario ni tenga BYPASSRLS.
8. **Después de diciembre.** Pasarela de pago, factura, correos, premios y otras fechas.

Los premios y nominaciones pueden esperar a la etapa 8 si falta tiempo.

## Reglas que se conservan de la app anterior
- Una ronda es un solo círculo: cada persona da y recibe una vez.
- «No deben tocarse» vale en ambos sentidos. «Debe regalarle a» va en un sentido.
- Solo entran al sorteo los aprobados con 3 regalos. La lista se bloquea al publicar.
- Cambiar una regla descarta el borrador.
- Nominar es votar: un voto definitivo por persona y categoría.

## Glosario
- **Negocio:** cliente de la plataforma. **Evento:** celebración de un negocio; es lo que se paga y lo que se mantiene separado.
- **Organizador:** cuenta de un negocio. **Dueño:** administra la plataforma (`is_staff`).
- **Participante:** persona inscrita en un evento. El mismo DNI puede estar en varios eventos.
- **Borrador:** ronda sin publicar. **Ronda:** círculo de personas que aún no tenían amigo secreto.

## Registro
### 2026-12-02 · Creación
- Proyecto nuevo en vez de convertir el anterior, porque aquel ya tiene personas reales.
- PostgreSQL local propio en `.pgdata`, puerto 55432. El usuario de la app no es superusuario a propósito: un superusuario ignora los candados.
- Pruebas de separación escritas antes que los modelos y vistas fallar.
- Se quitaron 9 protecciones a propósito, una por una: las pruebas detectaron las 9.
- La migración de candados se aplicó, se revirtió y se volvió a aplicar.
