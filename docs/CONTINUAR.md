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
5. El sitio será **secretfriend.ikoodev.com**. Todavía no está publicado.
6. **Gratis como gancho**: la app promociona a **Ikoodev** (ikoodev.com). Solo los grupos grandes pagan un plan **Pro** barato.
7. El pago real se construye después. Por ahora hay un **pago de prueba**, porque primero se quiere probar.

## Propuesto, falta confirmar
| Tema | Propuesta | Motivo |
|---|---|---|
| Qué se paga exactamente | Ver el borrador **y** publicar | Si ver las parejas fuera gratis, podrían copiarlas y no pagar |
| Forma de pago real | Por definir. Yape solo sirve en Perú | Primero se prueba con el pago de prueba |
| Precio | Gratis hasta 20 personas. Pro hasta 100 por S/ 19. Más de 100: escribir a Ikoodev | El dueño pidió gratis con límite y Pro barato; los números los propuso Claude |
| Personas por ronda | 4 como mínimo | Con 2 o 3 se deduce quién regala |
| Servidor | Por definir | El servidor actual es compartido y tiene poco espacio |

## Hecho
- **Separación entre negocios dentro de PostgreSQL.** Sin abrir un evento no se lee ni escribe nada. Una fila no puede apuntar a otro evento.
- Cuentas de organizador, negocios, eventos y código de invitación.
- Tablas de participantes, regalos, reglas, borrador, sorteo y premios.
- Algoritmo del sorteo y tratamiento de imágenes, copiados del proyecto anterior.

- **Entrada, inscritos, regalos, sorteo, pago de prueba y pantallas.** Se puede probar completo: ver [README](../README.md).

### Dónde está cada cosa
- `business/`: cuentas, negocios, eventos, pedidos de pago (`payments.py`), límite de intentos (`attempts.py`).
- `exchange/`: participantes (`services.py`), regalos (`gifts.py`), sorteo (`draw.py`), cobro según personas (`billing.py`), quién pregunta (`access.py`).
- `frontend/src/`: `Organizer.jsx` (`/`), `Participant.jsx` (`/i/<código>`), `Payment.jsx` (`/pago/<referencia>`).

### Cómo funciona el pago
- Se cobra según las personas que entran: las ya sorteadas más las listas. Crecer solo cuesta la diferencia.
- Previsualizar y publicar revisan el pago. Los números están en un solo lugar: `PLANS` en `business/payments.py`.
- Un pedido nunca cambia de precio: si cambia, se reemplaza por otro. Repetir un resultado no cambia nada.
- Un pago de prueba **deja de contar** si `TEST_PAYMENTS` está apagado. Por defecto está apagado en el sitio real.
- La pasarela real llamará a `payments.settle`, igual que la página de prueba.

### Promoción de Ikoodev
- Pie de todas las pantallas, tarjeta en el panel del organizador y tarjeta después de conocer al amigo secreto.
- Cada enlace dice desde dónde se hizo clic (`utm_medium`). No envía datos del evento ni de la persona.
- El texto «Desarrollo de software a medida» viene de ikoodev.com. El 2026-12-02 esa página casi no mostraba texto ni contacto a un lector automático.

### Otras decisiones
- Los cambios de un evento se hacen de uno en uno (`access.locked`), sin impedir que la gente se inscriba.
- Las imágenes son privadas: solo las abren su dueño y quien le regala. No hay `/media/`.
- Los nombres del equipo se muestran solo a personas aprobadas, porque cualquiera con el enlace puede inscribirse.
- Después de publicar, el organizador ya no ve las parejas. Antes sí, en el borrador.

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
1. **Probar.** El dueño lo prueba en su computadora y dice qué cambiar.
2. **Confirmar** los números del plan gratis y Pro, y el mínimo de 4 personas.
3. **Servidor de prueba** en secretfriend.ikoodev.com, con el pago de prueba. Preguntar antes. HTTPS, imágenes fuera de la carpeta pública, copias fuera del servidor, límite de registros por minuto en Nginx. Comprobar que el usuario de la base no sea superusuario ni tenga BYPASSRLS.
4. **Pago real** y términos y privacidad.
5. **Panel del dueño.** Negocios, pagos y soporte, sin ver parejas. Hoy una contraseña olvidada de organizador se cambia con `manage.py changepassword`.
6. **Después de diciembre.** Pasarela de pago, factura, correos, premios y otras fechas.

Los premios y nominaciones pueden esperar a la etapa 6 si falta tiempo.

## Falta para vender en otros países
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

### 2026-12-02 · Recorrido completo con pago de prueba
- Etapas de inscritos, regalos, sorteo, pago de prueba y pantallas. En cada una las pruebas se escribieron primero y se vieron fallar.
- Calidad del servidor: 180 pruebas que ejecutan todo el código, CRAP máximo 7, sin código repetido. Mutator puso 76 errores y vio 71; los otros 5 se cubrieron y se comprobaron a mano.
- Calidad de las pantallas: 38 pruebas, 97 % de las líneas, CRAP máximo 8.1. Mutator no se usó en las pantallas.
- Tres recorridos en Chrome con servidor y base reales: pago, sorteo y amigo secreto; clave olvidada; un negocio no ve a otro.
- Chrome descubrió un defecto: tras cambiar la clave temporal, la persona se quedaba en el formulario con las claves escritas. Corregido con prueba.
- Se revisaron capturas de celular y computadora y se arreglaron cortes, textos encimados y letra pequeña.
- Las letras ya no se piden a Google.

### 2026-12-02 · Gratis con límite, Pro y promoción
- Se cambiaron los planes y se agregó Ikoodev. Las pruebas se escribieron primero y se vieron fallar.
- Calidad: 183 pruebas del servidor y 47 de las pantallas; 4 recorridos en Chrome, uno de un grupo gratis. Se revisaron capturas de celular y computadora.
