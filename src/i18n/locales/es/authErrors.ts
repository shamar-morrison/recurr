import type en from '../en/authErrors';
import type { Strings } from '../types';

const authErrors: Strings<typeof en> = {
  title: 'Error al iniciar sesión',
  minLength_one: 'Tener al menos {{count}} carácter',
  minLength_other: 'Tener al menos {{count}} caracteres',
  maxLength_one: 'Tener como máximo {{count}} carácter',
  maxLength_other: 'Tener como máximo {{count}} caracteres',
  lowercase: 'Incluir una letra minúscula',
  uppercase: 'Incluir una letra mayúscula',
  number: 'Incluir un número',
  special: 'Incluir un carácter especial',
  passwordMust: 'Tu contraseña debe:',
  noGoogleAccount: 'No se encontró ninguna cuenta de Google. Inténtalo de nuevo.',
  inProgress: 'Inicio de sesión en curso',
  inProgressBody: 'Espera a que termine el inicio de sesión actual.',
  playServices: 'Google Play Services no está disponible en este dispositivo.',
  googleFailed: 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.',
  createTitle: '¿Crear una cuenta?',
  createBody: 'No encontramos una cuenta con este correo y contraseña. ¿Quieres crear una ahora?',
  createButton: 'Crear cuenta',
  existsTitle: 'La cuenta ya existe',
  existsBody:
    'Ya existe una cuenta con este correo. Usa la contraseña correcta, o continúa con Google si así te registraste.',
  tooMany: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
  network: 'Error de red. Revisa tu conexión e inténtalo de nuevo.',
  emailFailed: 'No se pudo continuar con el correo. Inténtalo de nuevo.',
  incorrect: 'Correo o contraseña incorrectos.',
};
export default authErrors;
