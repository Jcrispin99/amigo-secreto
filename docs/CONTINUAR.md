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
7. El plan gratis es hasta 20 personas. Pro hasta 100 por S/ 19. Más de 100: escribir a Ikoodev.
8. **Idiomas** y un **selector de diseños**.
9. El trabajador ve **dos pantallas**: una tarjeta con su amigo secreto y sus regalos, y «Los más» (proponer y votar, un voto por categoría).
10. El pago real se construye después. Por ahora hay un **pago de prueba**, porque primero se quiere probar.

## Propuesto, falta confirmar
| Tema | Propuesta | Motivo |
|---|---|---|
| Qué se paga exactamente | Ver el borrador **y** publicar | Si ver las parejas fuera gratis, podrían copiarlas y no pagar |
| Forma de pago real | Por definir. Yape solo sirve en Perú | Primero se prueba con el pago de prueba |
| Idiomas para empezar | Español, inglés, portugués, francés, italiano y alemán | Cubren América y buena parte de Europa y África |
| Quién aprueba las categorías | El organizador, antes de que se vean | Evita categorías ofensivas |
| Los votos | Se ve cuántos hay; los nombres, solo al publicar | Nadie sabe quién votó por quién |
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
- Pie de todas las pantallas y tarjeta en el panel del organizador. El trabajador solo ve el pie, para que su pantalla quede con una sola tarjeta.
- Cada enlace dice desde dónde se hizo clic (`utm_medium`). No envía datos del evento ni de la persona.
- El texto «Desarrollo de software a medida» viene de ikoodev.com. El 2026-12-02 esa página casi no mostraba texto ni contacto a un lector automático.

### «Los más»
- `exchange/awards.py`. Un trabajador aprobado propone; el organizador aprueba, agrega, quita y publica. Máximo 40 categorías.
- Un voto definitivo por persona y categoría. Nadie vota por sí mismo. Puede haber empate.
- Ni el organizador ve quién votó por quién. Los nombres aparecen al publicar, y ya no cambia nada.
- Retirar la aprobación borra los votos dados y recibidos, si aún no se publicó. Quien sale en los resultados no se puede borrar.

### Diseños
- Cinco: Papel de regalo, Cartel chicha, Correo secreto, La máquina y Suéter navideño. El dueño los aprobó en este lienzo privado: https://claude.ai/artifact/18MKwuJnTD2MAxUAHiZvGY
- El organizador elige en «Evento»: diseño, con sorpresa o directo, y su mensaje. Lo prueba en un celular dibujado antes de guardar.
- **Con sorpresa** el nombre queda tapado hasta que la persona juega. Ese celular lo recuerda y no vuelve a taparlo. **Directo** lo muestra al entrar.
- Cada diseño es un archivo en `frontend/src/designs/`, con tres dibujos: fondo, invitación y tapa. Solo se descarga el del equipo, unos 6 KB más sus letras.
- Lo común a los cinco está en `Guest.jsx`, `Reveal.jsx` y `guest.css`.
- Los colores están en los bloques `[data-theme]` de `styles.css`; los de cada dibujo, en su archivo. Una prueba revisa que los textos se lean bien.
- Para agregar uno: `THEMES` en `business/models.py` y en `themes.js`, su archivo en `designs/`, `DESIGNS` en `Guest.jsx`, su nombre en `Presentation.jsx` y su bloque de colores.
- Los invitados y el panel no comparten estilo: cambiar uno no cambia el otro.
- Si el equipo tiene hasta 8 personas, se vota tocando su cara. Si son más, se busca por nombre.

### Panel del organizador
- Estilo **Tablero de juego**, elegido por el dueño en este lienzo privado (opción B): https://claude.ai/artifact/FxpWF1ao3eNeKJnmCmRDvx
- El panel tiene un solo estilo, aunque cada equipo vea otro diseño. Lo decidió el dueño.
- Cuatro casillas: compartir, aprobar, esperar los regalos y sortear. La ficha está en la primera que falta. Si alguien nuevo se inscribe, la ficha retrocede.
- «Es tu turno» dice qué hacer ahora y deja aprobar a tres personas sin salir de Inicio.
- La ruleta gira 1.7 segundos y después se pide el sorteo al servidor. Solo es un dibujo: no decide nada. Con más de 24 personas no escribe nombres.
- `Shell.jsx` (menú y entrada), `Facts.jsx` (datos de arriba), `Journey.jsx` (tablero y turno), `Roster.jsx` (jugadores), `DrawPlanner.jsx` y `Wheel.jsx` (sorteo), `team.js` (en qué va cada persona), `panel.css` (su estilo).

### Idiomas
- El texto se escribe en español en el código. Pantallas: `t("…")` y `frontend/src/locales/`. Servidor: `_("…")` y `locale/`.
- **El país decide el idioma.** El país sale de la zona horaria del equipo, sin IP y sin preguntar a nadie (`frontend/src/country.js`). Donde no se habla ninguno de los nuestros: el del navegador, o inglés.
- La bandera de arriba abre «País» e «Idioma». Cambiar el país cambia también el idioma. La elección se guarda en ese navegador como `es-PE`.
- El país también decide cómo se escriben montos y fechas.
- Paquetes: `i18next` y `react-i18next` (textos), `countries-list`, `countries-and-timezones` y `country-flag-icons`. Ninguno trae traducciones: las nuestras siguen en `locales/` y solo se descarga la que se usa.
- Cada texto es una variable y cada idioma es un archivo con su valor: `frontend/src/locales/fr.json`. Al elegir un idioma se carga su archivo y la página cambia.
- Para agregar un idioma: `LANGUAGES` en `i18n.js` y en `settings.py`, su archivo en `frontend/src/locales/` y su `django.po`. Las pruebas dicen qué texto falta.
- Se investigó y se descartó: traductor de Chrome (no funciona en celulares) y traductores por internet (verían nombres y deseos, o cobran).
- Las pruebas fallan si un texto nuevo no está marcado o traducido.
- Al cambiar un texto del servidor: editar `locale/*/LC_MESSAGES/django.po` y ejecutar `manage.py compilemessages -i .venv` (necesita gettext).

### Otras decisiones
- Los cambios de un evento se hacen de uno en uno (`access.locked`), sin impedir que la gente se inscriba.
- Las imágenes son privadas: solo las abren su dueño y quien le regala. No hay `/media/`.
- Los nombres del equipo se muestran solo a personas aprobadas (para votar), porque cualquiera con el enlace puede inscribirse.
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
2. **Confirmar** el mínimo de 4 personas por ronda, y revisar las traducciones con alguien que hable cada idioma.
3. **Servidor de prueba** en secretfriend.ikoodev.com, con el pago de prueba. Preguntar antes. HTTPS, imágenes fuera de la carpeta pública, copias fuera del servidor, límite de registros por minuto en Nginx. Comprobar que el usuario de la base no sea superusuario ni tenga BYPASSRLS.
   - El MCP de Hostinger ya está conectado en la computadora del dueño (2026-12-02). Sirve para VPS, firewall, copias y DNS. No ejecuta comandos ni copia archivos: para eso, SSH.
   - Primer paso en un chat nuevo: **solo mirar** (qué VPS hay, espacio libre, dónde está el DNS de ikoodev.com y si ahí vive el proyecto antiguo). Luego proponer un plan y preguntar.
   - Nunca por MCP sin permiso expreso: comprar, reinstalar, restaurar copias, crear una copia (borra la anterior) o cambiar la clave del servidor.
   - Reparto propuesto: el dueño crea el repositorio **privado** y vacío en GitHub y pasa su dirección; Claude sube el código y prepara el servidor, preguntando antes de cada paso. El servidor lee GitHub con una llave de solo lectura.
4. **Pago real** y términos y privacidad.
5. **Panel del dueño.** Negocios, pagos y soporte, sin ver parejas. Hoy una contraseña olvidada de organizador se cambia con `manage.py changepassword`.
6. **Después de diciembre.** Pasarela de pago, factura, correos y otras fechas.

## Falta para vender en otros países
- **Pago:** una pasarela que cobre desde otros países.
- **Hora:** todo usa la hora de Lima.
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

### 2026-12-02 · «Los más», pantallas simples, diseños e idiomas
- Cada parte se hizo con pruebas escritas primero y vistas fallar, y en su propio commit.
- Al releer se vio que dos personas con el mismo nombre sumarían sus votos: se corrigió con prueba.
- En celular no salía el dibujo de la entrada: ahora sale, para que se note el diseño.
- Calidad: 216 pruebas del servidor (ejecutan todo el código) y 217 de las pantallas (97 % de las líneas). CRAP máximo 8.1. Sin código repetido en el servidor.
- Errores puestos a propósito en `awards.py`: 19; las pruebas vieron 18 y el otro no cambiaba nada, así que se quitó ese dato. Las pantallas no se probaron así.
- Siete recorridos en Chrome. Se revisaron capturas de celular y computadora.
- Las traducciones las hizo Claude; nadie más las ha revisado.

### 2026-12-02 · Idioma según el país
- El dueño pidió un paquete de idiomas que se elija según el país. Las pruebas se escribieron primero y se vieron fallar.
- Se descartó averiguar el país por IP: obliga a guardar o enviar un dato personal.
- Calidad: 217 pruebas del servidor, 236 de las pantallas y 7 recorridos en Chrome. Uno abre la página con reloj de São Paulo y navegador en inglés: sale en portugués.
- Se pusieron 39 errores a propósito. Los que no se vieron al inicio se cubrieron con pruebas o eran ajustes que sobraban, y se quitaron.
- La página pesa 36 KB más al descargarse, por las listas de países y los paquetes.

### 2026-12-02 · Seis idiomas y sin imágenes
- El dueño aprobó los cinco diseños y pidió más idiomas. Se agregaron francés, italiano y alemán: 271 textos de pantalla y 83 mensajes del servidor cada uno. Falta que los revise alguien que los hable.
- El dueño no quiere imágenes: se borraron las capturas y las pruebas de Chrome ya no las crean.
- Calidad: 217 pruebas del servidor, 248 de las pantallas y 8 recorridos en Chrome. Uno abre todas las pestañas del celular en los seis idiomas y falla si un texto se corta. De 6 errores puestos a propósito, 2 no se vieron al inicio: se mejoraron esas pruebas.

### 2026-12-02 · Los cinco diseños
- Se construyeron los cinco diseños aprobados y la sección para elegirlos. Las pruebas se escribieron primero y se vieron fallar.
- Al mirarlos en Chrome se corrigió: la carta asomaba por debajo del sobre, los nombres largos se partían o chocaban con el fondo, y la palabra alemana no cabía en el suéter.
- Calidad: 219 pruebas del servidor, 298 de las pantallas (97 % de las líneas) y 9 recorridos en Chrome. Uno abre los cinco diseños en los seis idiomas. Otro comprueba que nada se ve antes de jugar. CRAP máximo 7.
- Errores puestos a propósito en las pantallas: 59. Al inicio no se vieron 31: se agregaron pruebas y ahora se ven todos, menos uno que era código de más y se quitó.
- No se dejaron imágenes.

### 2026-12-02 · Panel como tablero de juego
- El dueño eligió la opción B del lienzo. Antes de construir se leyó otra vez: no la había editado.
- Las pruebas se escribieron primero y se vieron fallar.
- Los invitados no cambiaron: se compararon 27 934 piezas de los cinco diseños, antes y después. Solo los avisos y las preguntas usan ahora las letras del panel.
- Chrome descubrió que la ruleta, al girar, ensanchaba la página en el celular. Corregido.
- Calidad: 219 pruebas del servidor, 350 de las pantallas (98 % de las líneas) y 10 recorridos en Chrome. Uno nuevo mide si todo el texto del panel se lee, en tres anchos. CRAP máximo 7.
- Errores puestos a propósito: 70. Al inicio no se vieron 11: se mejoraron las pruebas y ahora se ven todos.
- Traducciones nuevas: 31 textos en cinco idiomas, hechas por Claude. Nadie más las ha revisado. No se dejaron imágenes.
