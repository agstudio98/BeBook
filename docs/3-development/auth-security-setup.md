# Configuración de captcha y recuperación por SMS

## Variables de Render

En el servicio **frontend estático**, cargar `VITE_TURNSTILE_SITE_KEY` con la clave pública del widget de Cloudflare Turnstile. Como Vite incorpora esta variable durante el build, guardar y volver a desplegar el frontend después de configurarla.

En el servicio **backend**, cargar como variables secretas:

- `TURNSTILE_SECRET_KEY`: clave secreta del mismo widget de Turnstile.
- `TWILIO_ACCOUNT_SID`: SID de la cuenta Twilio.
- `TWILIO_AUTH_TOKEN`: token de autenticación Twilio.
- `TWILIO_FROM_NUMBER`: número emisor habilitado en Twilio, en formato internacional.

No guardar estos valores en Git ni en el código del frontend.

## Flujo

- Después de tres contraseñas incorrectas, el login exige una validación Turnstile. El backend valida el token con Cloudflare.
- El usuario guarda su número celular en el perfil con formato E.164, por ejemplo `+5493511234567`, y lo verifica mediante un código SMS de seis dígitos.
- “Olvidé mi contraseña” envía un código SMS al celular ya verificado. El código vence en 10 minutos y admite hasta cinco intentos.
- Al confirmar el código, se habilita el cambio de contraseña. La sesión se invalida al guardar la nueva contraseña.
- Los envíos de SMS tienen un intervalo mínimo de 60 segundos; las solicitudes de recuperación se limitan por IP.
