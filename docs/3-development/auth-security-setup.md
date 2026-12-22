# Configuración de captcha y recuperación por SMS

## Variables de Render

En el servicio **frontend estático**, cargar `VITE_TURNSTILE_SITE_KEY` con la clave pública del widget de Cloudflare Turnstile. Como Vite incorpora esta variable durante el build, guardar y volver a desplegar el frontend después de configurarla.

En el servicio **backend**, cargar como variables secretas:

- `TURNSTILE_SECRET_KEY`: clave secreta del mismo widget de Turnstile.
- `TWILIO_ACCOUNT_SID`: SID de la cuenta Twilio.
- `TWILIO_AUTH_TOKEN`: token de autenticación Twilio.
- `TWILIO_FROM_NUMBER`: número emisor habilitado en Twilio, en formato internacional.
- `MP_ACCESS_TOKEN`: credencial de prueba (`TEST-...`) primero; reemplazar por la credencial de producción al habilitar cobros reales.
- `MP_WEBHOOK_SECRET`: clave secreta de la notificación Payments de Mercado Pago.
- `FRONTEND_URL`: `https://bebook-frontend.onrender.com`.
- `BACKEND_PUBLIC_URL`: URL HTTPS pública de la API. En Render puede omitirse si `RENDER_EXTERNAL_URL` ya está disponible.

No guardar estos valores en Git ni en el código del frontend.

## Flujo

- Después de tres contraseñas incorrectas, el login exige una validación Turnstile. El backend valida el token con Cloudflare.
- El usuario guarda su número celular en el perfil con formato E.164, por ejemplo `+5493511234567`, y lo verifica mediante un código SMS de seis dígitos.
- “Olvidé mi contraseña” envía un código SMS al celular ya verificado. El código vence en 10 minutos y admite hasta cinco intentos.
- Al confirmar el código, se habilita el cambio de contraseña. La sesión se invalida al guardar la nueva contraseña.
- Los envíos de SMS tienen un intervalo mínimo de 60 segundos; las solicitudes de recuperación se limitan por IP.

## Pagos

- El checkout envía al comprador a Mercado Pago, que muestra los medios habilitados para la cuenta, incluidas Visa y Mastercard cuando estén disponibles.
- El backend crea cada orden con los productos y precios leídos desde MongoDB; los precios y totales del navegador no se aceptan como autoridad.
- Para las publicaciones físicas, se valida y guarda calle, ciudad, provincia y código postal, y se incluye la dirección en la preferencia de checkout.
- Una orden solo queda pagada después de recibir el webhook firmado y confirmar el pago consultando a Mercado Pago.
- En Mercado Pago, configurar **Webhooks → Payments** con `https://<BACKEND_PUBLIC_URL>/api/orders/mercadopago/webhook` y copiar la clave generada a `MP_WEBHOOK_SECRET`.
- Para pruebas usar credenciales de prueba. Los pagos reales requieren credenciales de producción y la cuenta de vendedor habilitada por Mercado Pago.
- El antiguo formulario local de tarjetas se eliminó. En el primer arranque del backend se quita de MongoDB el campo de métodos locales heredados, que podía contener números y CVV.
