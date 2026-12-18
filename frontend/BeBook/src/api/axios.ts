import axios from 'axios';

const getBaseURL = () => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const pointsToThisComputer = configuredUrl && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(configuredUrl);
  const url = !configuredUrl || pointsToThisComputer ? '/api' : configuredUrl;
  return url.endsWith('/') ? url.slice(0, -1) : url;
};

const API = axios.create({
  baseURL: getBaseURL(),
});

// Interceptor para agregar el token automáticamente
API.interceptors.request.use(
  (config) => {
    const userInfo = localStorage.getItem('userInfo');
    if (userInfo) {
      try {
        const { token } = JSON.parse(userInfo);
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch (error) {
        console.error('Error parsing userInfo from localStorage', error);
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar errores de respuesta (especialmente 401)
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn('Sesión expirada o no autorizada. Cerrando sesión...');
      localStorage.removeItem('userInfo');
      // Podrías redirigir a /auth aquí si no usas un estado global que reaccione al localStorage
      if (window.location.pathname !== '/auth') {
        window.location.href = '/auth';
      }
    }
    return Promise.reject(error);
  }
);

export default API;
