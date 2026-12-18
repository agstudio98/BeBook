# Guía de desarrollo - BeBook

## 1. Prerequisites
Ensure you have the following installed:
- **Node.js** (v20.19 or higher)
- **MongoDB** (Local instance or Atlas URI)
- **npm** (incluido con Node.js)

## 2. Instalación y configuración
Desde la raíz del repositorio, instala todas las dependencias con npm:
```bash
npm install
```

Copia `backend/.env.example` como `backend/.env` y cambia `JWT_SECRET` por una clave aleatoria. Si usas inicio con Google, completa también `GOOGLE_CLIENT_ID` y crea `frontend/BeBook/.env.local` a partir de su `.env.example`.

## 3. Ejecutar en la computadora o en un dispositivo físico
Con MongoDB iniciado y el archivo `.env` configurado, ejecuta desde la raíz:
```bash
npm run dev
```

Vite mostrará la dirección local y la dirección de red. Abre la dirección de red desde un teléfono conectado a la misma Wi-Fi. La web se sirve en el puerto `5173` y las llamadas a `/api` se envían al backend en el puerto `5000`.

Si el sistema tiene firewall, permite conexiones entrantes al puerto `5173` en la red privada. La API queda detrás del proxy de Vite. Para Google OAuth, agrega la dirección de red usada en los orígenes JavaScript autorizados del cliente OAuth y define `VITE_GOOGLE_CLIENT_ID` en `frontend/BeBook/.env.local`.

También puedes iniciar cada parte por separado desde la raíz con `npm run dev:api` y `npm run dev:web`.

## 4. Pruebas
Para ejecutar las pruebas del backend:
```bash
npm test
```

## 5. Directory Structure
- `/backend`: Express API, Mongoose models, and controllers.
- `/frontend/BeBook`: React application with TypeScript and Tailwind CSS.
- `/docs`: Project documentation.
